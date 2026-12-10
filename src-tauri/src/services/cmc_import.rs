//! Import of a CoinMarketCap "transaction history" CSV into an existing wallet.
//!
//! Tokens are matched by ticker. The preview tells, for each one, whether the wallet already has
//! an asset with that symbol and which catalog coins share it; the person then decides where each
//! token goes (existing asset, catalog coin, new manual asset or nowhere). Rows already recorded
//! (same type, date, quantity and price) are skipped, so importing the same file twice is safe.

use std::collections::HashMap;

use portfolio_core::api::*;
use portfolio_core::currency::is_stablecoin;
use portfolio_core::model::*;
use portfolio_core::quote::CatalogCoin;
use portfolio_io::cmc::{CmcFile, CmcRow};
use portfolio_store::Store;
use rust_decimal::Decimal;

use crate::state::{CmdError, CmdResult};

const MAX_CANDIDATES: usize = 5;

/// Wallet asset with this ticker (crypto first, then manual, then anything else).
fn asset_by_symbol(assets: &[Asset], symbol: &str) -> Option<Asset> {
    let rank = |a: &Asset| match a.kind {
        AssetKind::Crypto => 0,
        AssetKind::Manual => 1,
        AssetKind::Fiat => 2,
    };
    assets
        .iter()
        .filter(|a| a.symbol.eq_ignore_ascii_case(symbol))
        .min_by_key(|a| rank(a))
        .cloned()
}

/// Catalog coins whose ticker is exactly `symbol`, highest market cap first.
fn candidates(store: &Store, symbol: &str) -> CmdResult<Vec<CatalogCoin>> {
    let mut c: Vec<CatalogCoin> = store
        .search_catalog(symbol, 50)?
        .into_iter()
        .filter(|c| c.symbol.eq_ignore_ascii_case(symbol))
        .collect();
    c.sort_by_key(|c| c.rank.unwrap_or(u32::MAX));
    c.truncate(MAX_CANDIDATES);
    Ok(c)
}

fn duplicates(rows: &[&CmcRow], existing: &[Transaction]) -> u32 {
    rows.iter()
        .filter(|r| existing.iter().any(|t| r.matches(t)))
        .count() as u32
}

pub fn preview(
    store: &Store,
    file: &CmcFile,
    file_name: &str,
    wallet_id: &str,
) -> CmdResult<CmcPreview> {
    let assets = store.assets_of(wallet_id)?;
    let mut tokens = vec![];
    if file.valid() {
        for symbol in file.symbols() {
            let rows: Vec<&CmcRow> = file.rows_of(&symbol).collect();
            let count = |ty| rows.iter().filter(|r| r.tx_type == ty).count() as u32;
            let sum = |ty| -> Decimal {
                rows.iter()
                    .filter(|r| r.tx_type == ty)
                    .map(|r| r.quantity)
                    .sum()
            };
            let existing = asset_by_symbol(&assets, &symbol);
            let dups = match &existing {
                Some(a) => duplicates(&rows, &store.transactions_of(&a.id)?),
                None => 0,
            };
            tokens.push(CmcTokenPreview {
                buys: count(TxType::Buy),
                sells: count(TxType::Sell),
                net_quantity: sum(TxType::Buy) - sum(TxType::Sell),
                price_min: rows.iter().map(|r| r.unit_price).min().unwrap_or_default(),
                price_max: rows.iter().map(|r| r.unit_price).max().unwrap_or_default(),
                existing_asset_id: existing.as_ref().map(|a| a.id.clone()),
                existing_asset_name: existing.as_ref().map(|a| a.name.clone()),
                candidates: candidates(store, &symbol)?,
                duplicates: dups,
                symbol,
            });
        }
    }
    Ok(CmcPreview {
        valid: file.valid(),
        errors: file.errors.clone(),
        portfolio_name: portfolio_io::cmc::portfolio_name(file_name),
        utc_offset: file.utc_offset.clone(),
        price_currency: file.price_currency.clone(),
        first_date: file.rows.first().map(|r| r.date),
        last_date: file.rows.last().map(|r| r.date),
        transactions: file.rows.len() as u32,
        tokens,
        ignored: file.ignored.clone(),
    })
}

#[derive(Debug)]
pub struct Applied {
    pub transactions: u32,
    pub duplicates: u32,
    pub assets_created: u32,
}

fn invalid_choice(symbol: &str) -> CmdError {
    let mut e = CmdError::new(
        "cmc.invalid_choice",
        format!("invalid destination for {symbol}"),
    );
    e.field = Some(symbol.to_string());
    e
}

/// Writes the chosen tokens into the wallet, all or nothing. Everything is resolved and
/// validated before the first write.
pub fn apply(
    store: &mut Store,
    file: &CmcFile,
    wallet_id: &str,
    choices: &[CmcChoice],
) -> CmdResult<Applied> {
    if !file.valid() {
        return Err(CmdError::new("cmc.invalid_file", "invalid file"));
    }
    let mut wallet = store.wallet(wallet_id)?;
    let mut assets = store.assets_of(wallet_id)?;
    let choice: HashMap<&str, &CmcChoice> =
        choices.iter().map(|c| (c.symbol.as_str(), c)).collect();

    let mut new_assets: Vec<Asset> = vec![];
    let mut txs: Vec<Transaction> = vec![];
    let mut dup_total = 0u32;
    for symbol in file.symbols() {
        let Some(c) = choice.get(symbol.as_str()) else {
            return Err(invalid_choice(&symbol));
        };
        let rows: Vec<&CmcRow> = file.rows_of(&symbol).collect();
        let asset = match c.target {
            CmcTargetKind::Skip => continue,
            CmcTargetKind::Existing => c
                .asset_id
                .as_deref()
                .and_then(|id| assets.iter().find(|a| a.id == id))
                .cloned()
                .ok_or_else(|| invalid_choice(&symbol))?,
            CmcTargetKind::Coin => {
                let coin_id = c
                    .coin_id
                    .as_deref()
                    .ok_or_else(|| invalid_choice(&symbol))?;
                let reuse = assets
                    .iter()
                    .find(|a| a.kind == AssetKind::Crypto && a.coin_id.as_deref() == Some(coin_id))
                    .cloned();
                match reuse {
                    Some(a) => a,
                    None => {
                        let coin = store
                            .catalog_by_id(coin_id)?
                            .ok_or_else(|| invalid_choice(&symbol))?;
                        let a = Asset {
                            id: new_id(),
                            wallet_id: wallet.id.clone(),
                            kind: AssetKind::Crypto,
                            coin_id: Some(coin.id.clone()),
                            symbol: coin.symbol.to_uppercase(),
                            name: coin.name.clone(),
                            image: coin.image.clone(),
                            manual_price: None,
                            manual_price_currency: None,
                        };
                        new_assets.push(a.clone());
                        a
                    }
                }
            }
            CmcTargetKind::Manual => {
                let reuse = assets
                    .iter()
                    .find(|a| a.kind == AssetKind::Manual && a.symbol.eq_ignore_ascii_case(&symbol))
                    .cloned();
                match reuse {
                    Some(a) => a,
                    None => {
                        let last = rows.last().map(|r| r.unit_price);
                        let a = Asset {
                            id: new_id(),
                            wallet_id: wallet.id.clone(),
                            kind: AssetKind::Manual,
                            coin_id: None,
                            symbol: symbol.clone(),
                            name: symbol.clone(),
                            image: None,
                            manual_price: last,
                            manual_price_currency: Some(file.price_currency.clone()),
                        };
                        new_assets.push(a.clone());
                        a
                    }
                }
            }
        };
        asset.validate()?;
        if !assets.iter().any(|a| a.id == asset.id) {
            assets.push(asset.clone());
        }
        let existing = store.transactions_of(&asset.id).unwrap_or_default();
        for r in rows {
            if existing.iter().any(|t| r.matches(t)) {
                dup_total += 1;
                continue;
            }
            let t = r.to_transaction(&asset.id, &file.price_currency);
            t.validate().map_err(|e| {
                let mut err: CmdError = e.into();
                err.message = format!("line {}: {}", r.line, err.message);
                err
            })?;
            txs.push(t);
        }
    }

    // Stablecoins count as cash by default, as when an asset is added by hand.
    let mut wallet_changed = false;
    for a in &new_assets {
        if is_stablecoin(&a.symbol) && !wallet.cash_asset_ids.contains(&a.id) {
            wallet.cash_asset_ids.push(a.id.clone());
            wallet_changed = true;
        }
    }
    store.atomic(|s| {
        for a in &new_assets {
            s.upsert_asset(a)?;
        }
        if wallet_changed {
            s.upsert_wallet(&wallet)?;
        }
        for t in &txs {
            s.upsert_transaction(t)?;
        }
        Ok(())
    })?;
    Ok(Applied {
        transactions: txs.len() as u32,
        duplicates: dup_total,
        assets_created: new_assets.len() as u32,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::services::{add_asset, create_wallet};
    use rust_decimal_macros::dec;

    const CSV: &str =
        "Date (UTC-3:00),Token,Type,Price (USD),Amount,Total value (USD),Fee,Fee Currency,Notes\n\
\"2025-03-01 10:00:00\",\"BTC\",\"sell\",\"50,000\",\"0.01\",\"500\",\"--\",\"\",\"\"\n\
\"2025-02-01 10:00:00\",\"ZZZ\",\"buy\",\"0.10\",\"100\",\"10\",\"--\",\"\",\"\"\n\
\"2025-01-20 10:00:00\",\"USDC\",\"buy\",\"1\",\"50\",\"50\",\"--\",\"\",\"\"\n\
\"2025-01-15 10:00:00\",\"BTC\",\"transfer\",\"40,000\",\"0.5\",\"20,000\",\"--\",\"\",\"\"\n\
\"2025-01-10 10:00:00\",\"BTC\",\"buy\",\"40,000\",\"0.02\",\"800\",\"--\",\"\",\"\"\n";

    fn setup() -> (Store, Wallet, Asset) {
        let mut s = Store::in_memory().unwrap();
        s.replace_catalog(&[
            CatalogCoin {
                id: "bitcoin".into(),
                symbol: "btc".into(),
                name: "Bitcoin".into(),
                image: None,
                rank: Some(1),
            },
            CatalogCoin {
                id: "usd-coin".into(),
                symbol: "usdc".into(),
                name: "USDC".into(),
                image: Some("usdc.png".into()),
                rank: Some(7),
            },
            CatalogCoin {
                id: "bridged-usdc".into(),
                symbol: "usdc".into(),
                name: "Bridged USDC".into(),
                image: None,
                rank: Some(900),
            },
        ])
        .unwrap();
        let w = create_wallet(
            &s,
            WalletInput {
                name: "Ledger".into(),
                color: "#F7931A".into(),
                icon: None,
                description: None,
            },
        )
        .unwrap();
        let btc = add_asset(
            &s,
            AssetInput {
                wallet_id: w.id.clone(),
                kind: AssetKind::Crypto,
                coin_id: Some("bitcoin".into()),
                symbol: "BTC".into(),
                name: "Bitcoin".into(),
                image: None,
                manual_price: None,
                manual_price_currency: None,
            },
        )
        .unwrap();
        (s, w, btc)
    }

    fn choose(symbol: &str, target: CmcTargetKind, id: Option<&str>) -> CmcChoice {
        CmcChoice {
            symbol: symbol.into(),
            target,
            asset_id: id
                .filter(|_| target == CmcTargetKind::Existing)
                .map(String::from),
            coin_id: id
                .filter(|_| target == CmcTargetKind::Coin)
                .map(String::from),
        }
    }

    #[test]
    fn preview_matches_wallet_assets_and_catalog() {
        let (s, w, btc) = setup();
        let f = portfolio_io::cmc::parse(CSV);
        let p = preview(&s, &f, "/tmp/Main_with_transaction_history.csv", &w.id).unwrap();
        assert!(p.valid);
        assert_eq!(p.portfolio_name.as_deref(), Some("Main"));
        assert_eq!(p.transactions, 4);
        assert_eq!(
            p.ignored,
            vec![CmcIgnored {
                kind: "transfer".into(),
                count: 1
            }]
        );
        let syms: Vec<&str> = p.tokens.iter().map(|t| t.symbol.as_str()).collect();
        assert_eq!(syms, vec!["BTC", "USDC", "ZZZ"]);
        let t_btc = &p.tokens[0];
        assert_eq!(t_btc.existing_asset_id.as_deref(), Some(btc.id.as_str()));
        assert_eq!((t_btc.buys, t_btc.sells), (1, 1));
        assert_eq!(t_btc.net_quantity, dec!(0.01));
        assert_eq!(
            (t_btc.price_min, t_btc.price_max),
            (dec!(40000), dec!(50000))
        );
        let usdc = &p.tokens[1];
        assert!(usdc.existing_asset_id.is_none());
        let ids: Vec<&str> = usdc.candidates.iter().map(|c| c.id.as_str()).collect();
        assert_eq!(ids, vec!["usd-coin", "bridged-usdc"], "by market cap");
        assert!(
            p.tokens[2].candidates.is_empty(),
            "token unknown to the catalog"
        );
    }

    #[test]
    fn apply_creates_missing_assets_and_skips_duplicates() {
        let (mut s, w, btc) = setup();
        let f = portfolio_io::cmc::parse(CSV);
        let choices = vec![
            choose("BTC", CmcTargetKind::Existing, Some(&btc.id)),
            choose("USDC", CmcTargetKind::Coin, Some("usd-coin")),
            choose("ZZZ", CmcTargetKind::Manual, None),
        ];
        let r = apply(&mut s, &f, &w.id, &choices).unwrap();
        assert_eq!((r.transactions, r.duplicates, r.assets_created), (4, 0, 2));

        let assets = s.assets_of(&w.id).unwrap();
        assert_eq!(assets.len(), 3);
        let usdc = assets.iter().find(|a| a.symbol == "USDC").unwrap();
        assert_eq!(usdc.coin_id.as_deref(), Some("usd-coin"));
        assert_eq!(usdc.image.as_deref(), Some("usdc.png"));
        assert!(s.wallet(&w.id).unwrap().cash_asset_ids.contains(&usdc.id));
        let zzz = assets.iter().find(|a| a.symbol == "ZZZ").unwrap();
        assert_eq!(zzz.kind, AssetKind::Manual);
        assert_eq!(zzz.manual_price, Some(dec!(0.1)));
        assert_eq!(zzz.manual_price_currency.as_deref(), Some("USD"));
        let btc_txs = s.transactions_of(&btc.id).unwrap();
        assert_eq!(btc_txs.len(), 2);
        assert!(btc_txs.iter().all(|t| t.price_currency == "USD"));

        // Same file again: nothing new, no extra assets.
        let again = apply(&mut s, &f, &w.id, &choices).unwrap();
        assert_eq!(
            (again.transactions, again.duplicates, again.assets_created),
            (0, 4, 0)
        );
        assert_eq!(s.transactions().unwrap().len(), 4);
        let p = preview(&s, &f, "x.csv", &w.id).unwrap();
        assert_eq!(p.tokens[0].duplicates, 2);
    }

    #[test]
    fn skip_and_invalid_choices() {
        let (mut s, w, btc) = setup();
        let f = portfolio_io::cmc::parse(CSV);
        let skip_all = vec![
            choose("BTC", CmcTargetKind::Skip, None),
            choose("USDC", CmcTargetKind::Skip, None),
            choose("ZZZ", CmcTargetKind::Skip, None),
        ];
        let r = apply(&mut s, &f, &w.id, &skip_all).unwrap();
        assert_eq!(r.transactions, 0);

        // A token without a decision, an asset from another wallet or an unknown coin: refused,
        // and nothing is written.
        let missing = vec![choose("BTC", CmcTargetKind::Existing, Some(&btc.id))];
        assert_eq!(
            apply(&mut s, &f, &w.id, &missing).unwrap_err().code,
            "cmc.invalid_choice"
        );
        let bad_coin = vec![
            choose("BTC", CmcTargetKind::Existing, Some(&btc.id)),
            choose("USDC", CmcTargetKind::Coin, Some("nope")),
            choose("ZZZ", CmcTargetKind::Skip, None),
        ];
        assert_eq!(
            apply(&mut s, &f, &w.id, &bad_coin)
                .unwrap_err()
                .field
                .as_deref(),
            Some("USDC")
        );
        assert!(s.transactions().unwrap().is_empty());
        assert_eq!(s.assets_of(&w.id).unwrap().len(), 1);
    }
}
