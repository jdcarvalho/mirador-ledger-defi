//! Target cash and rebalancing suggestions (RF8).
//!
//! Ajuste = Caixa atual − α · Total. Positive → buy assets; negative → sell assets.
//! A suggestion only appears when the cash percentage leaves α ± tolerance.

use rust_decimal::Decimal;
use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::model::Id;

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Holding {
    pub asset_id: Id,
    pub symbol: String,
    #[ts(type = "string")]
    pub quantity: Decimal,
    /// Current unit price in the wallet base currency.
    #[ts(type = "string")]
    pub price: Decimal,
    #[ts(type = "string")]
    pub avg_cost: Decimal,
    pub is_cash: bool,
}

impl Holding {
    pub fn value(&self) -> Decimal {
        self.quantity * self.price
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum RebalanceAction {
    Buy,
    Sell,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct RebalanceLeg {
    pub asset_id: Id,
    pub symbol: String,
    #[ts(type = "string")]
    pub value: Decimal,
    #[ts(type = "string")]
    pub quantity: Decimal,
    #[ts(type = "string")]
    pub price: Decimal,
    /// Projected average cost after the buy (buys only).
    #[ts(type = "string | null")]
    pub new_avg_cost: Option<Decimal>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct CashStatus {
    #[ts(type = "string")]
    pub cash_value: Decimal,
    #[ts(type = "string")]
    pub total_value: Decimal,
    #[ts(type = "string")]
    pub cash_pct: Decimal,
    #[ts(type = "string")]
    pub target_pct: Decimal,
    #[ts(type = "string")]
    pub band_pct: Decimal,
    pub in_band: bool,
    /// Signed adjustment: positive = buy assets, negative = sell assets.
    #[ts(type = "string")]
    pub adjustment: Decimal,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct RebalanceSuggestion {
    pub status: CashStatus,
    pub action: RebalanceAction,
    /// Absolute amount to move, in the base currency.
    #[ts(type = "string")]
    pub amount: Decimal,
    pub legs: Vec<RebalanceLeg>,
}

const HUNDRED: Decimal = Decimal::ONE_HUNDRED;
/// Quantities suggested are rounded to 8 decimal places.
const QTY_DP: u32 = 8;

pub fn cash_status(holdings: &[Holding], target_pct: Decimal, band_pct: Decimal) -> CashStatus {
    let total: Decimal = holdings.iter().map(Holding::value).sum();
    let cash: Decimal = holdings
        .iter()
        .filter(|h| h.is_cash)
        .map(Holding::value)
        .sum();
    let pct = if total.is_zero() {
        Decimal::ZERO
    } else {
        cash / total * HUNDRED
    };
    let in_band = total.is_zero() || (pct >= target_pct - band_pct && pct <= target_pct + band_pct);
    CashStatus {
        cash_value: cash,
        total_value: total,
        cash_pct: pct,
        target_pct,
        band_pct,
        in_band,
        adjustment: cash - target_pct / HUNDRED * total,
    }
}

pub fn suggest(
    holdings: &[Holding],
    target_pct: Decimal,
    band_pct: Decimal,
) -> Option<RebalanceSuggestion> {
    let status = cash_status(holdings, target_pct, band_pct);
    if status.in_band || status.adjustment.is_zero() {
        return None;
    }
    let action = if status.adjustment > Decimal::ZERO {
        RebalanceAction::Buy
    } else {
        RebalanceAction::Sell
    };
    let amount = status.adjustment.abs();
    let risk: Vec<&Holding> = holdings
        .iter()
        .filter(|h| !h.is_cash && h.value() > Decimal::ZERO && h.price > Decimal::ZERO)
        .collect();
    let risk_total: Decimal = risk.iter().map(|h| h.value()).sum();
    let legs = risk
        .iter()
        .map(|h| {
            let value = amount * h.value() / risk_total;
            let quantity = (value / h.price).round_dp(QTY_DP);
            let new_avg_cost = (action == RebalanceAction::Buy)
                .then(|| (h.quantity * h.avg_cost + quantity * h.price) / (h.quantity + quantity));
            RebalanceLeg {
                asset_id: h.asset_id.clone(),
                symbol: h.symbol.clone(),
                value,
                quantity,
                price: h.price,
                new_avg_cost,
            }
        })
        .collect();
    Some(RebalanceSuggestion {
        status,
        action,
        amount,
        legs,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use rust_decimal_macros::dec;

    fn h(id: &str, value: Decimal, cash: bool) -> Holding {
        Holding {
            asset_id: id.into(),
            symbol: id.to_uppercase(),
            quantity: value / dec!(100),
            price: dec!(100),
            avg_cost: dec!(100),
            is_cash: cash,
        }
    }

    #[test]
    fn prd_scenario_start_in_band() {
        let hs = [h("btc", dec!(80000), false), h("usdc", dec!(20000), true)];
        assert!(suggest(&hs, dec!(20), dec!(3)).is_none());
        assert_eq!(cash_status(&hs, dec!(20), dec!(3)).cash_pct, dec!(20));
    }

    #[test]
    fn prd_scenario_assets_up_25_sell_4000() {
        let hs = [h("btc", dec!(100000), false), h("usdc", dec!(20000), true)];
        let s = suggest(&hs, dec!(20), dec!(3)).unwrap();
        assert_eq!(s.action, RebalanceAction::Sell);
        assert_eq!(s.amount, dec!(4000));
        assert_eq!(s.status.cash_pct.round_dp(1), dec!(16.7));
        assert_eq!(s.legs[0].value, dec!(4000));
    }

    #[test]
    fn prd_scenario_assets_down_25_buy_4000() {
        let hs = [h("btc", dec!(60000), false), h("usdc", dec!(20000), true)];
        let s = suggest(&hs, dec!(20), dec!(3)).unwrap();
        assert_eq!(s.action, RebalanceAction::Buy);
        assert_eq!(s.amount, dec!(4000));
        assert_eq!(s.status.cash_pct, dec!(25));
    }

    #[test]
    fn legs_are_proportional_to_weight_and_project_average() {
        let mut btc = h("btc", dec!(45000), false);
        btc.avg_cost = dec!(50);
        let hs = [
            btc,
            h("eth", dec!(15000), false),
            h("usdc", dec!(20000), true),
        ];
        let s = suggest(&hs, dec!(20), dec!(3)).unwrap();
        assert_eq!(s.legs[0].value, dec!(3000));
        assert_eq!(s.legs[1].value, dec!(1000));
        assert_eq!(s.legs[0].quantity, dec!(30));
        // (450·50 + 30·100) / 480 = 53.125
        assert_eq!(s.legs[0].new_avg_cost, Some(dec!(53.125)));
        assert!(s.legs.iter().map(|l| l.value).sum::<Decimal>() == s.amount);
    }

    #[test]
    fn applying_the_suggestion_returns_to_target() {
        let hs = [h("btc", dec!(100000), false), h("usdc", dec!(20000), true)];
        let s = suggest(&hs, dec!(20), dec!(3)).unwrap();
        let after = [
            h("btc", dec!(100000) - s.amount, false),
            h("usdc", dec!(20000) + s.amount, true),
        ];
        assert_eq!(cash_status(&after, dec!(20), dec!(3)).cash_pct, dec!(20));
    }
}
