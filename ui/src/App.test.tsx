import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

// Canvas is not available in jsdom: replace the chart with a stub.
vi.mock("./components/EChart", () => ({
  EChart: ({ ariaLabel }: { ariaLabel: string }) => <div role="img" aria-label={ariaLabel} />,
  cssVar: () => "",
}));

import App from "./App";
import "./i18n";
import { resetMock } from "./mock/backend";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const flush = () => act(() => new Promise((r) => setTimeout(r, 30)));

let host: HTMLDivElement;
beforeAll(() => {
  window.matchMedia ??= (() => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  })) as never;
});
afterEach(() => {
  host?.remove();
  resetMock();
});

async function mount() {
  host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  await act(async () => root.render(<App />));
  await flush();
  await flush();
  return root;
}

const click = async (el: Element | null | undefined) => {
  expect(el).toBeTruthy();
  await act(async () => (el as HTMLElement).click());
  await flush();
};
const byText = (text: string) =>
  Array.from(document.querySelectorAll("button, a")).find((b) => b.textContent?.includes(text));

describe("App (mock backend)", () => {
  it("renders the consolidated portfolio with summary, table and sidebar", async () => {
    await mount();
    expect(document.body.textContent).toContain("Saldo total");
    expect(document.querySelectorAll("table.positions tbody tr").length).toBeGreaterThan(3);
    expect(document.body.textContent).toContain("Binance");
    expect(document.body.textContent).toContain("Aave principal");
  });

  it("opens a wallet with cash bar and rebalance suggestion", async () => {
    await mount();
    await click(byText("Binance"));
    expect(document.querySelector(".cashbar")).toBeTruthy();
    expect(document.body.textContent).toContain("Sugestão de rebalanceamento");
  });

  it("navigates to the Aave position, deposits, preferences and asset detail", async () => {
    await mount();
    await click(byText("Aave principal"));
    expect(document.body.textContent).toContain("0,02125 BTC");
    await click(byText("Novos depósitos"));
    expect(document.body.textContent).toContain("Capital próprio");
    await click(byText("Preferências"));
    expect(document.body.textContent).toContain("Moeda base");
    await click(byText("Todas"));
    await click(document.querySelector("table.positions tbody tr.clickable"));
    expect(document.body.textContent).toContain("Transações");
  });

  it("opens the transaction sheet and wallet dialog", async () => {
    await mount();
    await click(byText("Nova transação"));
    expect(document.querySelector('[role="dialog"]')?.textContent).toContain("Adicionar transação");
    await click(document.querySelector(".modal-x"));
    await click(byText("Nova carteira"));
    expect(document.querySelector('[role="dialog"]')?.textContent).toContain("Nova carteira");
  });
});
