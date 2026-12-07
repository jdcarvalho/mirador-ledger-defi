import { describe, expect, it } from "vitest";
import * as D from "./decimal";

describe("exact decimal helpers", () => {
  it("adds without float drift", () => {
    expect(D.add("0.1", "0.2")).toBe("0.3");
    expect(D.sub("0.3", "0.1")).toBe("0.2");
  });
  it("multiplies and divides", () => {
    expect(D.mul("0.05", "350000")).toBe("17500");
    // PRD use case 4: (0.15·300000 + 0.05·350000) / 0.2 = 312500
    expect(D.div(D.add(D.mul("0.15", "300000"), D.mul("0.05", "350000")), "0.2")).toBe("312500");
    expect(D.div("1", "0")).toBeNull();
  });
  it("compares and signs", () => {
    expect(D.cmp("16.6", "17")).toBe(-1);
    expect(D.sign("-0.000001")).toBe(-1);
    expect(D.sign("0")).toBe(0);
  });
  it("rounds half away from zero", () => {
    expect(D.round("1.234565", 5)).toBe("1.23457");
    expect(D.round("-1.5", 0)).toBe("-2");
  });
  it("parses pt-BR and en user input", () => {
    expect(D.parseInput("0,05")).toBe("0.05");
    expect(D.parseInput("1.234,56")).toBe("1234.56");
    expect(D.parseInput("1234.56")).toBe("1234.56");
    expect(D.parseInput(" 10 ")).toBe("10");
    expect(D.parseInput("abc")).toBeNull();
    expect(D.parseInput("")).toBeNull();
  });
});
