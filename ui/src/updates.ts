// New-version check: the backend asks GitHub for the latest published release (see
// src-tauri/src/updates.rs); the UI offers the download page, opened in the default browser.
import { api } from "./api";
import type { UpdateInfo } from "./bindings/UpdateInfo";

export const DOWNLOAD_PAGE = "https://jdcarvalho.github.io/mirador-ledger-defi/";
const SKIP_KEY = "mirador.skipUpdate";

export function downloadPageUrl(language: string | undefined): string {
  return `${DOWNLOAD_PAGE}?lang=${language?.startsWith("pt") ? "pt" : "en"}`;
}

export function skippedVersion(): string | null {
  try {
    return localStorage.getItem(SKIP_KEY);
  } catch {
    return null;
  }
}

export function skipVersion(version: string) {
  try {
    localStorage.setItem(SKIP_KEY, version);
  } catch {
    /* storage disabled */
  }
}

/** Opens a project page in the browser; in the browser preview, a new tab. */
export async function openProjectPage(url: string) {
  try {
    await api.openExternal(url);
  } catch {
    window.open(url, "_blank", "noopener");
  }
}

export type { UpdateInfo };
