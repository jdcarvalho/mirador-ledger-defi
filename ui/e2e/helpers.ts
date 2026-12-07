import { browser, $ } from "@wdio/globals";

export const mod = () => (process.platform === "darwin" ? "Meta" : "Control");

/** Clicks the first button whose text contains `text`. */
export async function clickButton(text: string) {
  const el = await $(`//button[contains(normalize-space(.), "${text}")]`);
  await el.waitForClickable();
  await el.click();
}

export async function fill(label: string, value: string) {
  const el = await $(`//label[span[contains(., "${label}")]]//input | //input[@aria-label="${label}"]`);
  await el.waitForDisplayed();
  await el.clearValue();
  await el.setValue(value);
}

export async function dialog() {
  const d = await $('[role="dialog"]');
  await d.waitForDisplayed();
  return d;
}

export async function waitText(text: string, timeout = 10_000) {
  await browser.waitUntil(async () => (await $("body").getText()).includes(text), {
    timeout,
    timeoutMsg: `"${text}" not found`,
  });
}

export async function createWallet(name: string) {
  await browser.keys([mod(), "n"]);
  await dialog();
  await fill("Nome", name);
  await clickButton("Salvar");
  await waitText(name);
}
