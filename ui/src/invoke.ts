import { invoke as tauriInvoke } from "@tauri-apps/api/core";

/** True when running inside the Tauri WebView (false in a plain browser / tests). */
export function isTauri(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

/**
 * Calls a Tauri command; outside Tauri the in-memory mock backend answers instead, so
 * `npm run dev` in a browser shows realistic data.
 */
export async function invoke<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  if (isTauri()) return tauriInvoke<T>(cmd, args);
  const { mockInvoke } = await import("./mock/backend");
  return (await mockInvoke(cmd, args ?? {})) as T;
}
