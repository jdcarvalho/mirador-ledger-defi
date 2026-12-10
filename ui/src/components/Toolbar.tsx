import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { api } from "../api";
import { minutesSince } from "../lib/format";
import { useApp } from "../store";

const IS_MAC = typeof navigator !== "undefined" && /Mac/i.test(navigator.platform || navigator.userAgent);
export const MOD = IS_MAC ? "⌘" : "Ctrl+";

export function Toolbar() {
  const { t } = useTranslation();
  const { state, refreshing, refresh, privacy, togglePrivacy, openDialog, route, settings } = useApp();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  const mins = minutesSince(state?.lastQuoteAt, now);
  const updated =
    mins === null
      ? t("toolbar.neverUpdated")
      : mins === 0
        ? t("toolbar.updatedNow")
        : t("toolbar.updatedAgo", { min: mins });
  const stale = mins !== null && mins > 30;
  const walletId = route.kind === "portfolio" ? route.walletId : null;

  return (
    <header className="toolbar" data-tauri-drag-region>
      <h1 className="app-title" data-tauri-drag-region>
        {t("app.title")}
      </h1>
      <div className="toolbar-actions">
        {state && state.wallets.length > 0 && (
          <button className="btn ghost" onClick={() => openDialog({ kind: "tx", opts: { walletId } })}>
            + {t("toolbar.newTransaction")}
          </button>
        )}
        <ImportMenu
          onUrutau={() => openDialog({ kind: "import", path: null })}
          onCmc={() => openDialog({ kind: "cmc", walletId })}
        />
        <button className="btn ghost" onClick={() => openDialog({ kind: "export" })} title={`${MOD}E`}>
          {t("toolbar.export")}
        </button>
        <button
          className="icon-btn"
          onClick={togglePrivacy}
          aria-pressed={privacy}
          aria-label={privacy ? t("toolbar.privacyOn") : t("toolbar.privacyOff")}
          title={`${privacy ? t("toolbar.privacyOn") : t("toolbar.privacyOff")} (${IS_MAC ? "⇧⌘H" : "Ctrl+Shift+H"})`}
        >
          {privacy ? "🙈" : "👁"}
        </button>
        {settings?.appLock && (
          <button
            className="icon-btn"
            onClick={() => void api.lockNow().catch(() => {})}
            aria-label={t("toolbar.lock")}
            title={`${t("toolbar.lock")} (${MOD}L)`}
          >
            🔒
          </button>
        )}
        <span className={`updated ${stale ? "stale" : ""}`} aria-live="polite">
          {stale && <span className="badge warn">{t("toolbar.stale")}</span>} {updated}
        </span>
        <button
          className="btn primary refresh"
          onClick={() => void refresh()}
          disabled={refreshing}
          aria-busy={refreshing}
          title={`${MOD}R`}
        >
          {refreshing ? <span className="spinner" aria-hidden="true" /> : "⟳"}{" "}
          {refreshing ? t("toolbar.refreshing") : t("toolbar.refresh")}
          <kbd>{MOD}R</kbd>
        </button>
      </div>
    </header>
  );
}

/** "Importar ▾": Urutau backup (JSON) or CoinMarketCap transaction history (CSV). */
function ImportMenu({ onUrutau, onCmc }: { onUrutau: () => void; onCmc: () => void }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);
  const pick = (f: () => void) => () => {
    setOpen(false);
    f();
  };
  return (
    <div className="menu-wrap" ref={ref}>
      <button
        className="btn ghost"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        {t("toolbar.import")} <span aria-hidden="true">▾</span>
      </button>
      {open && (
        <div className="menu" role="menu">
          <button role="menuitem" autoFocus onClick={pick(onUrutau)}>
            <span>Urutau</span>
            <span className="muted small">JSON · {MOD}O</span>
          </button>
          <button role="menuitem" onClick={pick(onCmc)}>
            <span>CoinMarketCap</span>
            <span className="muted small">CSV</span>
          </button>
        </div>
      )}
    </div>
  );
}
