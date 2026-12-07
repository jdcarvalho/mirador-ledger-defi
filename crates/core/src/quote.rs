//! Quotes and currency conversion.

use std::collections::BTreeMap;

use chrono::{DateTime, Duration, Utc};
use rust_decimal::Decimal;
use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::cost::Fx;

/// Quotes older than this get the "stale price" badge (RF3.5).
pub const STALE_AFTER_MINUTES: i64 = 30;

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Quote {
    pub coin_id: String,
    pub symbol: String,
    /// Price per currency (lowercase ISO code → price).
    #[ts(type = "Record<string, string>")]
    pub prices: BTreeMap<String, Decimal>,
    /// Percent changes (e.g. "2.5" = +2.5%), in USD terms.
    #[ts(type = "string | null")]
    pub change_1h: Option<Decimal>,
    #[ts(type = "string | null")]
    pub change_24h: Option<Decimal>,
    #[ts(type = "string | null")]
    pub change_7d: Option<Decimal>,
    #[ts(type = "string | null")]
    pub market_cap_usd: Option<Decimal>,
    #[ts(type = "string | null")]
    pub volume_24h_usd: Option<Decimal>,
    /// 7-day hourly prices in USD (display only).
    #[serde(default)]
    #[ts(type = "Array<string>")]
    pub sparkline_7d: Vec<Decimal>,
    #[serde(default)]
    pub image: Option<String>,
    pub fetched_at: DateTime<Utc>,
    pub source: String,
}

impl Quote {
    pub fn price_in(&self, currency: &str, fx: &FxTable) -> Option<Decimal> {
        let c = currency.to_lowercase();
        if let Some(p) = self.prices.get(&c) {
            return Some(*p);
        }
        let usd = self.prices.get("usd")?;
        fx.convert(*usd, "USD", currency)
    }

    pub fn is_stale(&self, now: DateTime<Utc>) -> bool {
        now - self.fetched_at > Duration::minutes(STALE_AFTER_MINUTES)
    }
}

/// Exchange rates expressed as units of currency per 1 USD.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS, Default)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct FxTable {
    #[ts(type = "Record<string, string>")]
    pub per_usd: BTreeMap<String, Decimal>,
    pub fetched_at: Option<DateTime<Utc>>,
}

impl FxTable {
    pub fn with(mut self, code: &str, per_usd: Decimal) -> Self {
        self.per_usd.insert(code.to_uppercase(), per_usd);
        self
    }

    fn per_usd(&self, code: &str) -> Option<Decimal> {
        let c = code.to_uppercase();
        if c == "USD" {
            return Some(Decimal::ONE);
        }
        self.per_usd.get(&c).copied()
    }
}

impl Fx for FxTable {
    fn rate(&self, from: &str, to: &str) -> Option<Decimal> {
        if from.eq_ignore_ascii_case(to) {
            return Some(Decimal::ONE);
        }
        let f = self.per_usd(from)?;
        let t = self.per_usd(to)?;
        if f.is_zero() {
            return None;
        }
        Some(t / f)
    }
}

/// Catalog entry for autocomplete (RF2.1).
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct CatalogCoin {
    pub id: String,
    pub symbol: String,
    pub name: String,
    #[serde(default)]
    pub image: Option<String>,
    #[serde(default)]
    pub rank: Option<u32>,
}

/// Well-known coin ids for display units and the Binance fallback.
pub fn well_known_coin_id(symbol: &str) -> Option<&'static str> {
    Some(match symbol.to_uppercase().as_str() {
        "BTC" | "WBTC" | "CBBTC" => "bitcoin",
        "ETH" | "WETH" => "ethereum",
        "SOL" => "solana",
        "USDT" => "tether",
        "USDC" => "usd-coin",
        "DAI" => "dai",
        "BNB" => "binancecoin",
        "XRP" => "ripple",
        "ADA" => "cardano",
        "POL" | "MATIC" => "polygon-ecosystem-token",
        "AAVE" => "aave",
        "LINK" => "chainlink",
        "ARB" => "arbitrum",
        "OP" => "optimism",
        "WSTETH" => "wrapped-steth",
        "GHO" => "gho",
        _ => return None,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use rust_decimal_macros::dec;

    #[test]
    fn fx_cross_rates() {
        let fx = FxTable::default()
            .with("BRL", dec!(5))
            .with("EUR", dec!(0.9));
        assert_eq!(fx.rate("USD", "BRL"), Some(dec!(5)));
        assert_eq!(fx.rate("BRL", "USD"), Some(dec!(0.2)));
        assert_eq!(fx.convert(dec!(10), "BRL", "BRL"), Some(dec!(10)));
        assert_eq!(fx.convert(dec!(9), "EUR", "BRL"), Some(dec!(50)));
        assert_eq!(fx.rate("USD", "XXX"), None);
    }
}
