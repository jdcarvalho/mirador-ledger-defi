import { $, browser, expect } from "@wdio/globals";
import { clickButton, dialog, fill, mod, waitText } from "../helpers";

describe("Compra sem preço (RF2.6)", () => {
  it("saves a buy with blank price as estimated", async () => {
    await clickButton("Ledger");
    await browser.keys([mod(), "t"]);
    const d = await dialog();
    await d.$('input[type="search"]').setValue("bitcoin");
    await clickButton("BTC");
    await fill("Quantidade", "0,05");
    await expect(d.$("small*=usará a cotação de mercado")).toBeDisplayed();
    // Live average cost panel appears while typing.
    await expect(d.$(".sim-panel")).toBeDisplayed();
    await clickButton("Salvar");
    await waitText("Transação salva");
    await expect($("table.positions .badge.est")).toBeDisplayed();
  });
});
