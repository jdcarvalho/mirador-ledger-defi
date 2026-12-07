//! Decimal helpers: API BigDecimal strings and on-chain integers.

use std::str::FromStr;

use alloy_primitives::U256;
use rust_decimal::Decimal;

use crate::DefiError;

/// Parses a decimal string that may exceed 28 significant digits (extra digits are cut).
pub fn parse_dec(s: &str) -> Result<Decimal, DefiError> {
    let s = s.trim();
    if let Ok(d) = Decimal::from_str(s) {
        return Ok(d);
    }
    if let Ok(d) = Decimal::from_scientific(s) {
        return Ok(d);
    }
    // Too many digits: keep the integer part and as many fraction digits as fit.
    if let Some((int, frac)) = s.split_once('.') {
        let int_digits = int
            .trim_start_matches(['-', '+'])
            .trim_start_matches('0')
            .len();
        let keep = 28usize.saturating_sub(int_digits.max(1));
        let cut: String = frac.chars().take(keep).collect();
        if let Ok(d) = Decimal::from_str(&format!("{int}.{cut}")) {
            return Ok(d);
        }
    }
    Err(DefiError::Parse(format!("invalid decimal '{s}'")))
}

/// `raw / 10^decimals` as a Decimal.
pub fn from_units(raw: U256, decimals: u32) -> Result<Decimal, DefiError> {
    let digits = raw.to_string();
    let s = if decimals == 0 {
        digits
    } else if digits.len() as u32 > decimals {
        let (i, f) = digits.split_at(digits.len() - decimals as usize);
        format!("{i}.{f}")
    } else {
        format!(
            "0.{}{}",
            "0".repeat((decimals as usize) - digits.len()),
            digits
        )
    };
    parse_dec(&s).map(|d| d.normalize())
}

#[cfg(test)]
mod tests {
    use super::*;
    use rust_decimal_macros::dec;

    #[test]
    fn parses_long_decimals() {
        assert_eq!(parse_dec("0.81").unwrap(), dec!(0.81));
        let hf = parse_dec("1.8059126338959874145188706044").unwrap();
        assert_eq!(hf.round_dp(4), dec!(1.8059));
        assert!(parse_dec("abc").is_err());
    }

    #[test]
    fn converts_units() {
        assert_eq!(
            from_units(U256::from(115618337u64), 8).unwrap(),
            dec!(1.15618337)
        );
        assert_eq!(from_units(U256::from(5u64), 6).unwrap(), dec!(0.000005));
        assert_eq!(
            from_units(U256::from(23117430904u64), 6).unwrap(),
            dec!(23117.430904)
        );
        assert_eq!(from_units(U256::from(7u64), 0).unwrap(), dec!(7));
    }
}
