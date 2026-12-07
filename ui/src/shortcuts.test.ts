import { describe, expect, it } from "vitest";
import { shortcutFor } from "./shortcuts";

const k = (
  key: string,
  o: Partial<{ metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; altKey: boolean }> = {},
) => ({
  key,
  metaKey: false,
  ctrlKey: false,
  shiftKey: false,
  altKey: false,
  ...o,
});

describe("keyboard shortcuts", () => {
  it("maps ⌘ and Ctrl combos", () => {
    expect(shortcutFor(k("r", { metaKey: true }))).toBe("refresh");
    expect(shortcutFor(k("R", { ctrlKey: true }))).toBe("refresh");
    expect(shortcutFor(k("n", { metaKey: true }))).toBe("new-wallet");
    expect(shortcutFor(k("t", { ctrlKey: true }))).toBe("new-transaction");
    expect(shortcutFor(k("e", { metaKey: true }))).toBe("export");
    expect(shortcutFor(k("o", { ctrlKey: true }))).toBe("import");
    expect(shortcutFor(k("H", { metaKey: true, shiftKey: true }))).toBe("privacy");
    expect(shortcutFor(k("l", { metaKey: true }))).toBe("lock");
    expect(shortcutFor(k("L", { ctrlKey: true }))).toBe("lock");
  });
  it("ignores plain keys", () => {
    expect(shortcutFor(k("r"))).toBeNull();
    expect(shortcutFor(k("x", { metaKey: true }))).toBeNull();
  });
});
