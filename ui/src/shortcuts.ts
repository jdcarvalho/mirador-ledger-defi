import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { api } from "./api";
import { useApp } from "./store";

export type ShortcutAction =
  "new-wallet" | "new-transaction" | "refresh" | "export" | "import" | "privacy" | "lock";

/**
 * Maps a keydown to an action. ⌘ on macOS, Ctrl on Windows/Linux (either is accepted).
 * The UI is the single source of these shortcuts (the native menu registers no accelerators).
 */
export function shortcutFor(
  e: Pick<KeyboardEvent, "key" | "metaKey" | "ctrlKey" | "shiftKey" | "altKey">,
): ShortcutAction | null {
  const mod = e.metaKey || e.ctrlKey;
  if (!mod || e.altKey) return null;
  const k = e.key.toLowerCase();
  if (e.shiftKey) return k === "h" ? "privacy" : null;
  switch (k) {
    case "n":
      return "new-wallet";
    case "t":
      return "new-transaction";
    case "r":
      return "refresh";
    case "e":
      return "export";
    case "o":
      return "import";
    case "l":
      return "lock";
    default:
      return null;
  }
}

export function useShortcuts() {
  const { openDialog, refresh, togglePrivacy, route, state, settings, toast } = useApp();
  const { t } = useTranslation();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const action = shortcutFor(e);
      if (!action) return;
      // Always block the WebView defaults (⌘R reload, ⌘N new window, ⌘O open…).
      e.preventDefault();
      const walletId = route.kind === "portfolio" ? route.walletId : null;
      switch (action) {
        case "new-wallet":
          openDialog({ kind: "wallet", wallet: null });
          break;
        case "new-transaction":
          if (state?.wallets.length) openDialog({ kind: "tx", opts: { walletId } });
          break;
        case "refresh":
          void refresh();
          break;
        case "export":
          openDialog({ kind: "export" });
          break;
        case "import":
          openDialog({ kind: "import", path: null });
          break;
        case "privacy":
          togglePrivacy();
          break;
        case "lock":
          if (settings?.appLock) void api.lockNow().catch(() => {});
          else toast(t("lock.enableFirst"), "info");
          break;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openDialog, refresh, togglePrivacy, route, state, settings, toast, t]);
}
