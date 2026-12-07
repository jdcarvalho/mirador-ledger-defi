import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("./components/EChart", () => ({
  EChart: ({ ariaLabel }: { ariaLabel: string }) => <div role="img" aria-label={ariaLabel} />,
  cssVar: () => "",
}));

import App from "./App";
import "./i18n";
import { openedUrls, resetMock } from "./mock/backend";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const flush = () => act(() => new Promise((r) => setTimeout(r, 30)));

let host: HTMLDivElement;
beforeAll(() => {
  window.matchMedia ??= (() => ({ matches: false, addEventListener() {}, removeEventListener() {} })) as never;
});
afterEach(() => {
  host?.remove();
  resetMock();
  localStorage.clear();
  openedUrls.length = 0;
  vi.useRealTimers();
});

async function start() {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  host = document.createElement("div");
  document.body.appendChild(host);
  await act(async () => createRoot(host).render(<App />));
  await flush();
  await act(async () => vi.advanceTimersByTime(5000));
  await flush();
}
const banner = () => document.querySelector(".update-banner");
const button = (el: Element, text: string) =>
  Array.from(el.querySelectorAll("button")).find((b) => b.textContent === text) as HTMLButtonElement;

describe("new version check", () => {
  it("suggests the newer release and opens the download page", async () => {
    localStorage.setItem("mockUpdate", "1");
    await start();
    expect(banner()?.textContent).toContain("Mirador 1.14.0 está disponível");
    await act(async () => button(banner()!, "Baixar").click());
    await flush();
    expect(openedUrls).toEqual(["https://jdcarvalho.github.io/mirador-ledger-defi/?lang=pt"]);
    await act(async () => button(banner()!, "Pular esta versão").click());
    expect(banner()).toBeNull();
    expect(localStorage.getItem("mirador.skipUpdate")).toBe("1.14.0");
  });

  it("stays quiet when up to date", async () => {
    await start();
    expect(banner()).toBeNull();
  });
});
