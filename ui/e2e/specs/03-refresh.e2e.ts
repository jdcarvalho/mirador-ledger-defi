import { $, browser, expect } from "@wdio/globals";
import { mod, waitText } from "../helpers";

describe("Atualizar cotações (RF3.2)", () => {
  it("refreshes with ⌘R/Ctrl+R without reloading the WebView", async () => {
    const marker = await browser.execute(
      () => ((window as unknown as { __marker: number }).__marker = Date.now()),
    );
    await browser.keys([mod(), "r"]);
    const btn = await $("button.refresh");
    await btn.waitForEnabled({ timeout: 15_000 });
    // Either fresh quotes or a friendly message (rate limit / offline) — never a raw error.
    await browser.waitUntil(async () =>
      /Atualizado|ativos atualizados|Limite de requisições|Sem conexão/.test(await $("body").getText()),
    );
    const same = await browser.execute(() => (window as unknown as { __marker: number }).__marker);
    expect(same).toBe(marker);
    await waitText("Atualizado");
  });
});
