import { $, expect } from "@wdio/globals";
import { clickButton, dialog, fill, waitText } from "../helpers";

describe("Caixa-alvo e rebalanceamento (RF8)", () => {
  it("suggests and records a rebalance that brings cash back to target", async () => {
    await clickButton("Ledger");
    await clickButton("Editar");
    await dialog();
    await fill("Caixa-alvo (%)", "50");
    await clickButton("Salvar");
    await waitText("Sugestão de rebalanceamento");
    await clickButton("Registrar");
    await waitText("caixa de volta ao alvo");
    await expect($(".rebalance")).not.toBeExisting();
    await expect($(".cashbar .badge.ok")).toBeDisplayed();
  });
});
