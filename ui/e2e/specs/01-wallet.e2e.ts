import { $, expect } from "@wdio/globals";
import { clickButton, createWallet, dialog, waitText } from "../helpers";

describe("Carteiras", () => {
  it("shows the empty state on a fresh install", async () => {
    await waitText("Crie sua primeira carteira");
    await expect($("button=Importar JSON")).toBeDisplayed();
  });

  it("creates a wallet from the empty state and with ⌘N", async () => {
    await clickButton("Criar carteira");
    await dialog();
    await $('//label[span[contains(., "Nome")]]//input').setValue("Ledger");
    await clickButton("Salvar");
    await waitText("Ledger");
    await createWallet("Binance");
    const items = await $$(".sidebar .nav-item");
    await expect(items).toBeElementsArrayOfSize({ gte: 3 });
  });
});
