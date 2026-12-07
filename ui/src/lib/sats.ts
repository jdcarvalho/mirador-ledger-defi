// BTC ↔ satoshi conversion for quantity inputs. Exact: goes through the decimal helpers, never floats.
import * as D from "./decimal";

export type BtcUnit = "btc" | "sats";

const SATS_PER_BTC = "100000000";
const STORAGE_KEY = "btcInputUnit";

export function isBtc(symbol: string | null | undefined, coinId?: string | null): boolean {
  return coinId === "bitcoin" || symbol?.toUpperCase() === "BTC";
}

/** A quantity typed in `unit` as BTC (plain decimal string). */
export function toBtc(qty: string, unit: BtcUnit): string {
  return unit === "sats" ? (D.div(qty, SATS_PER_BTC) ?? qty) : qty;
}

/** A BTC quantity expressed in `unit`. */
export function fromBtc(btc: string, unit: BtcUnit): string {
  return unit === "sats" ? D.mul(btc, SATS_PER_BTC) : btc;
}

/**
 * Rewrites what the user typed when the unit changes. Uses a comma when the user typed one or
 * the locale's separator is a comma. Text that is not a number is kept as is.
 */
export function convertText(text: string, from: BtcUnit, to: BtcUnit, decimalSep = "."): string {
  if (from === to) return text;
  const v = D.parseInput(text);
  if (v === null) return text;
  const out = fromBtc(toBtc(v, from), to);
  return text.includes(",") || decimalSep === "," ? out.replace(".", ",") : out;
}

export function loadUnit(): BtcUnit {
  try {
    return localStorage.getItem(STORAGE_KEY) === "sats" ? "sats" : "btc";
  } catch {
    return "btc";
  }
}

export function saveUnit(unit: BtcUnit): void {
  try {
    localStorage.setItem(STORAGE_KEY, unit);
  } catch {
    // Storage unavailable: the choice just isn't remembered.
  }
}
