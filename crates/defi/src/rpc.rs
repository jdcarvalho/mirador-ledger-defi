//! Raw JSON-RPC (eth_call / eth_blockNumber) with ABI encoding from `alloy-sol-types`.
//!
//! Used for the on-chain fallback when the Aave API is unavailable and for ENS.

use alloy_primitives::{keccak256, Address, Bytes, B256, U256};
use alloy_sol_types::{sol, SolCall};
use serde_json::{json, Value};

use crate::error::retry_after;
use crate::DefiError;

sol! {
    interface IPool {
        function getUserAccountData(address user) external view returns (
            uint256 totalCollateralBase,
            uint256 totalDebtBase,
            uint256 availableBorrowsBase,
            uint256 currentLiquidationThreshold,
            uint256 ltv,
            uint256 healthFactor
        );
        function getReserveNormalizedIncome(address asset) external view returns (uint256);
        function getReserveNormalizedVariableDebt(address asset) external view returns (uint256);
        function getReserveData(address asset) external view returns (uint256 configuration, uint128 liquidityIndex, uint128 currentLiquidityRate, uint128 variableBorrowIndex, uint128 currentVariableBorrowRate);
    }

    interface IPoolAddressesProvider {
        function getPriceOracle() external view returns (address);
    }

    interface IAaveOracle {
        function getAssetPrice(address asset) external view returns (uint256);
    }

    interface IUiPoolDataProviderV3 {
        // Return value decoded by hand: the UserReserveData struct changed between v3.0 (7 fields)
        // and v3.2+ (4 fields). See `decode_user_reserves`.
        function getUserReservesData(address provider, address user) external view returns (bytes);
    }

    interface IERC20Meta {
        function symbol() external view returns (string);
        function name() external view returns (string);
        function decimals() external view returns (uint8);
    }

    interface IEnsRegistry {
        function resolver(bytes32 node) external view returns (address);
    }

    interface IEnsResolver {
        function addr(bytes32 node) external view returns (address);
    }
}

pub const ENS_REGISTRY: &str = "0x00000000000C2E074eC69A0dFb2997BA6C7d2e1e";

pub struct RpcClient<'a> {
    pub http: &'a reqwest::Client,
    pub url: String,
}

impl RpcClient<'_> {
    async fn request(&self, method: &str, params: Value) -> Result<Value, DefiError> {
        let resp = self
            .http
            .post(&self.url)
            .json(&json!({ "jsonrpc": "2.0", "id": 1, "method": method, "params": params }))
            .send()
            .await?;
        if resp.status().as_u16() == 429 {
            return Err(DefiError::RateLimited {
                retry_after_secs: retry_after(resp.headers()),
            });
        }
        if !resp.status().is_success() {
            return Err(DefiError::Rpc(format!("HTTP {}", resp.status())));
        }
        let body: Value = resp.json().await?;
        if let Some(err) = body.get("error") {
            return Err(DefiError::Rpc(err.to_string()));
        }
        body.get("result")
            .cloned()
            .ok_or_else(|| DefiError::Rpc("missing result".into()))
    }

    pub async fn block_number(&self) -> Result<u64, DefiError> {
        let v = self.request("eth_blockNumber", json!([])).await?;
        let s = v
            .as_str()
            .ok_or_else(|| DefiError::Parse("blockNumber".into()))?;
        u64::from_str_radix(s.trim_start_matches("0x"), 16)
            .map_err(|e| DefiError::Parse(e.to_string()))
    }

    pub async fn call_raw(&self, to: Address, data: Vec<u8>) -> Result<Bytes, DefiError> {
        let v = self
            .request(
                "eth_call",
                json!([{ "to": to.to_string(), "data": Bytes::from(data).to_string() }, "latest"]),
            )
            .await?;
        let s = v
            .as_str()
            .ok_or_else(|| DefiError::Parse("eth_call result".into()))?;
        s.parse::<Bytes>()
            .map_err(|e| DefiError::Parse(e.to_string()))
    }

    pub async fn call<C: SolCall>(&self, to: Address, call: C) -> Result<C::Return, DefiError> {
        let out = self.call_raw(to, call.abi_encode()).await?;
        C::abi_decode_returns(&out).map_err(|e| DefiError::Parse(format!("{}: {e}", C::SIGNATURE)))
    }
}

pub fn parse_address(s: &str) -> Result<Address, DefiError> {
    let t = s.trim();
    if !(t.starts_with("0x") || t.starts_with("0X")) || t.len() != 42 {
        return Err(DefiError::InvalidAddress(s.to_string()));
    }
    // Checksum-insensitive: parse lowercase hex.
    t.to_ascii_lowercase()
        .parse::<Address>()
        .map_err(|_| DefiError::InvalidAddress(s.to_string()))
}

/// EIP-137 namehash.
pub fn namehash(name: &str) -> B256 {
    let mut node = B256::ZERO;
    if name.is_empty() {
        return node;
    }
    for label in name.rsplit('.') {
        let lh = keccak256(label.as_bytes());
        let mut buf = [0u8; 64];
        buf[..32].copy_from_slice(node.as_slice());
        buf[32..].copy_from_slice(lh.as_slice());
        node = keccak256(buf);
    }
    node
}

/// One reserve of `getUserReservesData`.
#[derive(Debug, Clone, PartialEq)]
pub struct UserReserve {
    pub asset: Address,
    pub scaled_a_token_balance: U256,
    pub usage_as_collateral: bool,
    pub scaled_variable_debt: U256,
    /// v3.0 only (stable rate was removed in v3.2).
    pub principal_stable_debt: U256,
}

/// Decodes `(UserReserveData[], uint8)` for both struct layouts (7 fields in v3.0/3.1,
/// 4 fields in v3.2+), deriving the element size from the payload length.
pub fn decode_user_reserves(data: &[u8]) -> Result<Vec<UserReserve>, DefiError> {
    let word = |i: usize| -> Result<U256, DefiError> {
        data.get(i * 32..i * 32 + 32)
            .map(U256::from_be_slice)
            .ok_or_else(|| DefiError::Parse("getUserReservesData: truncated".into()))
    };
    let offset: usize = word(0)?
        .try_into()
        .map_err(|_| DefiError::Parse("offset".into()))?;
    let base = offset / 32;
    let len: usize = word(base)?
        .try_into()
        .map_err(|_| DefiError::Parse("length".into()))?;
    if len == 0 {
        return Ok(vec![]);
    }
    let words_total = data.len() / 32;
    let fields = (words_total - base - 1) / len;
    if fields != 4 && fields != 7 {
        return Err(DefiError::Parse(format!(
            "unexpected UserReserveData size: {fields} words"
        )));
    }
    (0..len)
        .map(|i| {
            let s = base + 1 + i * fields;
            let addr_word = word(s)?.to_be_bytes::<32>();
            Ok(UserReserve {
                asset: Address::from_slice(&addr_word[12..]),
                scaled_a_token_balance: word(s + 1)?,
                usage_as_collateral: !word(s + 2)?.is_zero(),
                scaled_variable_debt: if fields == 4 {
                    word(s + 3)?
                } else {
                    word(s + 4)?
                },
                principal_stable_debt: if fields == 7 {
                    word(s + 5)?
                } else {
                    U256::ZERO
                },
            })
        })
        .collect()
}

pub const RAY: U256 = U256::from_limbs([0x9fd0803ce8000000, 0x33b2e3c, 0, 0]); // 1e27

pub fn ray_mul(a: U256, b: U256) -> U256 {
    (a * b + RAY / U256::from(2)) / RAY
}

#[cfg(test)]
mod tests {
    use super::*;
    use alloy_sol_types::SolValue;

    #[test]
    fn ray_constant() {
        assert_eq!(RAY, U256::from(10u64).pow(U256::from(27)));
    }

    #[test]
    fn namehash_vectors() {
        assert_eq!(namehash(""), B256::ZERO);
        assert_eq!(
            namehash("eth").to_string(),
            "0x93cdeb708b7545dc668eb9280176169d1c33cfd8ed6f04690a0bcc88a93fc4ae"
        );
        assert_eq!(
            namehash("foo.eth").to_string(),
            "0xde9b09fd7c5f901e23a3f19fecc54828e9c848539801e86591bd9801b019f84f"
        );
    }

    #[test]
    fn address_validation() {
        let a = parse_address("0x5e7A0c1d9b3f24e86a1c0d4b7f92e3a8c6b1d0f4").unwrap();
        assert_eq!(
            format!("{a:#x}"),
            "0x5e7a0c1d9b3f24e86a1c0d4b7f92e3a8c6b1d0f4"
        );
        assert!(parse_address("0x123").is_err());
        assert!(parse_address("5e7a0c1d9b3f24e86a1c0d4b7f92e3a8c6b1d0f40").is_err());
        assert!(parse_address("0xzz2c62c9793b8bfdf6a8c73f03021a2a96c82509").is_err());
    }

    #[test]
    fn decodes_both_user_reserve_layouts() {
        let asset = Address::repeat_byte(0x11);
        let v32: Vec<(Address, U256, bool, U256)> =
            vec![(asset, U256::from(5), true, U256::from(7))];
        let enc = (v32, U256::ZERO).abi_encode_params();
        let r = decode_user_reserves(&enc).unwrap();
        assert_eq!(r[0].asset, asset);
        assert_eq!(r[0].scaled_a_token_balance, U256::from(5));
        assert!(r[0].usage_as_collateral);
        assert_eq!(r[0].scaled_variable_debt, U256::from(7));

        type V30 = (Address, U256, bool, U256, U256, U256, U256);
        let v30: Vec<V30> = vec![
            (
                asset,
                U256::from(1),
                false,
                U256::ZERO,
                U256::from(9),
                U256::from(3),
                U256::ZERO,
            ),
            (
                Address::repeat_byte(0x22),
                U256::from(2),
                true,
                U256::ZERO,
                U256::ZERO,
                U256::ZERO,
                U256::ZERO,
            ),
        ];
        let r = decode_user_reserves(&(v30, U256::ZERO).abi_encode_params()).unwrap();
        assert_eq!(r.len(), 2);
        assert_eq!(r[0].scaled_variable_debt, U256::from(9));
        assert_eq!(r[0].principal_stable_debt, U256::from(3));
        assert_eq!(r[1].asset, Address::repeat_byte(0x22));

        let empty: Vec<(Address, U256, bool, U256)> = vec![];
        assert!(
            decode_user_reserves(&(empty, U256::ZERO).abi_encode_params())
                .unwrap()
                .is_empty()
        );
    }
}
