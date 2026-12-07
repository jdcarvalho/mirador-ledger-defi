import { tmpdir } from "node:os";
import { join } from "node:path";
import { $, browser, expect } from "@wdio/globals";
import { clickButton, mod, waitText } from "../helpers";

// WebDriver cannot drive the native file dialog: the UI reads window.__E2E_DIALOG_PATH__ instead.
const file = join(tmpdir(), `portfolio-e2e-${Date.now()}.json`);

describe("Exportar e importar JSON (RF5)", () => {
  before(async () => {
    await browser.execute(
      (p) => {
        const w = window as unknown as { __E2E_DIALOG_PATH__: string; __E2E_CONFIRM__: boolean };
        w.__E2E_DIALOG_PATH__ = p;
        w.__E2E_CONFIRM__ = true; // native confirmation dialogs cannot be driven either
      },
      file,
    );
  });

  it("exports everything and imports it back with merge (round-trip)", async () => {
    await browser.keys([mod(), "e"]);
    await clickButton("Exportar");
    await waitText("Exportado para");
    await browser.keys([mod(), "o"]);
    await waitText("Arquivo válido");
    await expect($("dd*=Ledger")).toBeDisplayed();
    await $('//label[contains(., "Mesclar")]//input').click();
    await clickButton("Importar");
    await waitText("Importação concluída");
    await waitText("Ledger");
  });
});
