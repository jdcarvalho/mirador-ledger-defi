import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { api } from "../api";
import { errorText, toUiError } from "../errors";
import { onBackendEvent } from "../events";
import { isTauri } from "../invoke";

/** Window shortcuts that still work on the lock screen: close, minimize, hide, quit. */
const WINDOW_KEYS = ["w", "m", "h", "q"];

/** Calls `cb(focused)` when the window gains or loses focus (hidden/minimized counts as lost). */
async function onWindowFocus(cb: (focused: boolean) => void): Promise<() => void> {
  if (isTauri()) {
    const { getCurrentWindow } = await import("@tauri-apps/api/window");
    return getCurrentWindow().onFocusChanged((e) => cb(e.payload));
  }
  const on = () => cb(true);
  const off = () => cb(false);
  window.addEventListener("focus", on);
  window.addEventListener("blur", off);
  return () => {
    window.removeEventListener("focus", on);
    window.removeEventListener("blur", off);
  };
}

/**
 * Covers the app with a lock screen while the backend says it's locked (app lock enabled in
 * Preferences): at startup and when the window comes back after the grace period. The app stays
 * mounted underneath (inert), so a form being filled isn't lost.
 */
export function LockGate({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const [locked, setLocked] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);

  const unlock = useCallback(async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError(null);
    try {
      await api.authenticateUser();
      setLocked(false);
    } catch (e) {
      // Cancelling is a choice, not an error worth shouting about.
      setError(toUiError(e).code === "lock.canceled" ? null : errorText(e));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, []);

  // Ask by itself once per lock, when the window is in front; after that (e.g. the prompt was
  // canceled) the button asks again. Leaving the window re-arms it.
  const askedRef = useRef(false);
  const askIfInFront = useCallback(() => {
    if (askedRef.current || !document.hasFocus()) return;
    askedRef.current = true;
    void unlock();
  }, [unlock]);

  useEffect(() => {
    api
      .lockStatus()
      .then((l) => {
        setLocked(l);
        if (l) askIfInFront();
      })
      .catch(() => setLocked(false));
  }, [askIfInFront]);

  // Locked by the backend: grace period over while away (ask when the window comes back), or
  // the lock button / shortcut (don't ask right away: the user meant to lock).
  useEffect(
    () =>
      onBackendEvent<{ manual: boolean }>("app-locked", (p) => {
        askedRef.current = !!p?.manual;
        setLocked(true);
      }),
    [],
  );

  useEffect(() => {
    let off: (() => void) | undefined;
    let cancelled = false;
    void onWindowFocus((focused) => {
      // The system prompt takes the focus while it's open: that isn't leaving the app.
      if (busyRef.current) return;
      if (!focused) {
        askedRef.current = false;
        void api.appAway();
      } else
        void api
          .appBack()
          .then((l) => {
            setLocked(l);
            if (l) askIfInFront();
          })
          .catch(() => {});
    }).then((u) => {
      if (cancelled) u();
      else off = u;
    });
    return () => {
      cancelled = true;
      off?.();
    };
  }, [askIfInFront]);

  // Locked: the app's shortcuts (⌘T, ⌘R…) must not act on the hidden screen. The window's own
  // (close ⌘W, minimize ⌘M, hide ⌘H, quit ⌘Q) keep working.
  useEffect(() => {
    if (locked === false) return;
    const swallow = (e: KeyboardEvent) => {
      const windowKey = !e.shiftKey && !e.altKey && WINDOW_KEYS.includes(e.key.toLowerCase());
      if ((e.metaKey || e.ctrlKey) && !windowKey) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    };
    window.addEventListener("keydown", swallow, true);
    return () => window.removeEventListener("keydown", swallow, true);
  }, [locked]);

  return (
    <>
      <div className="lock-host" inert={locked !== false} aria-hidden={locked !== false}>
        {children}
      </div>
      {locked !== false && (
        <div className="lock-screen" role="dialog" aria-modal="true" aria-labelledby="lock-title">
          {locked && (
            <div className="lock-box">
              <div className="lock-icon" aria-hidden="true">
                🔒
              </div>
              <h2 id="lock-title">{t("lock.title")}</h2>
              <p className="muted">{t("lock.hint")}</p>
              <button className="btn primary" disabled={busy} onClick={() => void unlock()} autoFocus>
                {busy ? t("lock.waiting") : t("lock.unlock")}
              </button>
              {error && (
                <p className="error-text" role="alert">
                  {error}
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </>
  );
}
