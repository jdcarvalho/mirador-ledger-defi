//! CoinMarketCap (Basic plan, user key). IDs differ from CoinGecko, so coins are matched by
//! symbol; results are keyed back to our coin ids.

use async_trait::async_trait;
use chrono::Utc;
use portfolio_core::quote::{FxTable, Quote};
use serde_json::Value;

use crate::num::dec;
use crate::{check, http_client, usd_only, CoinRef, QuoteError, QuoteProvider, QuoteResult};

pub const BASE_URL: &str = "https://pro-api.coinmarketcap.com";

pub struct CoinMarketCap {
    base: String,
    key: Option<String>,
    client: reqwest::Client,
}

impl CoinMarketCap {
    pub fn new(key: Option<String>) -> Self {
        Self::with_base(BASE_URL.into(), key)
    }
    pub fn with_base(base: String, key: Option<String>) -> Self {
        CoinMarketCap {
            base,
            key: key.filter(|k| !k.is_empty()),
            client: http_client(),
        }
    }

    async fn get(&self, path: &str, query: &[(&str, String)]) -> QuoteResult<Value> {
        let key = self.key.as_ref().ok_or(QuoteError::MissingKey)?;
        let resp = check(
            self.client
                .get(format!("{}{}", self.base, path))
                .header("X-CMC_PRO_API_KEY", key)
                .query(query)
                .send()
                .await,
        )
        .await?;
        resp.json()
            .await
            .map_err(|e| QuoteError::Parse(e.to_string()))
    }
}

#[async_trait]
impl QuoteProvider for CoinMarketCap {
    fn id(&self) -> &'static str {
        "coinmarketcap"
    }

    async fn markets(&self, coins: &[CoinRef]) -> QuoteResult<Vec<Quote>> {
        let mut symbols: Vec<String> = coins.iter().map(|c| c.symbol.to_uppercase()).collect();
        symbols.sort();
        symbols.dedup();
        let mut out = vec![];
        for chunk in symbols.chunks(100) {
            let v = self
                .get(
                    "/v2/cryptocurrency/quotes/latest",
                    &[("symbol", chunk.join(",")), ("convert", "USD".into())],
                )
                .await?;
            for c in coins {
                // v2 returns an array per symbol (several coins share tickers); take the top-ranked.
                let entry = match &v["data"][c.symbol.to_uppercase()] {
                    Value::Array(a) => a
                        .iter()
                        .min_by_key(|e| e["cmc_rank"].as_u64().unwrap_or(u64::MAX))
                        .cloned(),
                    Value::Object(_) => Some(v["data"][c.symbol.to_uppercase()].clone()),
                    _ => None,
                };
                let Some(e) = entry else { continue };
                let q = &e["quote"]["USD"];
                let Some(price) = dec(&q["price"]) else {
                    continue;
                };
                out.push(Quote {
                    coin_id: c.coin_id.clone(),
                    symbol: c.symbol.to_uppercase(),
                    prices: usd_only(price),
                    change_1h: dec(&q["percent_change_1h"]),
                    change_24h: dec(&q["percent_change_24h"]),
                    change_7d: dec(&q["percent_change_7d"]),
                    market_cap_usd: dec(&q["market_cap"]),
                    volume_24h_usd: dec(&q["volume_24h"]),
                    sparkline_7d: vec![],
                    image: e["id"].as_u64().map(|id| {
                        format!("https://s2.coinmarketcap.com/static/img/coins/64x64/{id}.png")
                    }),
                    fetched_at: Utc::now(),
                    source: "coinmarketcap".into(),
                });
            }
        }
        Ok(out)
    }

    async fn fx(&self, currencies: &[String]) -> QuoteResult<FxTable> {
        let mut fx = FxTable {
            fetched_at: Some(Utc::now()),
            ..Default::default()
        };
        // Basic plan allows one convert per call: price 1 USD in each currency.
        for c in currencies.iter().filter(|c| !c.eq_ignore_ascii_case("USD")) {
            let v = self
                .get(
                    "/v2/tools/price-conversion",
                    &[
                        ("amount", "1".into()),
                        ("symbol", "USD".into()),
                        ("convert", c.to_uppercase()),
                    ],
                )
                .await?;
            let data = if v["data"].is_array() {
                &v["data"][0]
            } else {
                &v["data"]
            };
            if let Some(p) = dec(&data["quote"][c.to_uppercase()]["price"]) {
                fx.per_usd.insert(c.to_uppercase(), p);
            }
        }
        Ok(fx)
    }
}
