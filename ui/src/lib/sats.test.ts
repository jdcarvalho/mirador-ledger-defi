import { describe, expect, it } from "vitest";
import { convertText, fromBtc, isBtc, toBtc } from "./sats";

describe("BTC ↔ sats", () => {
  it("recognizes bitcoin", () => {
    expect(isBtc("BTC")).toBe(true);
    expect(isBtc("btc")).toBe(true);
    expect(isBtc("WBTC", "bitcoin")).toBe(true);
    expect(isBtc("ETH")).toBe(false);
    expect(isBtc(undefined)).toBe(false);
  });
  it("converts exactly", () => {
    expect(toBtc("25771459", "sats")).toBe("0.25771459");
    expect(toBtc("1", "sats")).toBe("0.00000001");
    expect(toBtc("0.5", "btc")).toBe("0.5");
    expect(fromBtc("0.25771459", "sats")).toBe("25771459");
    expect(fromBtc("1", "sats")).toBe("100000000");
    expect(fromBtc("0.1", "btc")).toBe("0.1");
  });
  it("rewrites typed text on unit change", () => {
    expect(convertText("0,0001", "btc", "sats")).toBe("10000");
    expect(convertText("10000", "sats", "btc")).toBe("0.0001");
    expect(convertText("10000", "sats", "btc", ",")).toBe("0,0001");
    expect(convertText("1.5", "sats", "btc")).toBe("0.000000015");
    expect(convertText("abc", "btc", "sats")).toBe("abc");
    expect(convertText("", "btc", "sats")).toBe("");
    expect(convertText("2", "btc", "btc")).toBe("2");
  });
});
