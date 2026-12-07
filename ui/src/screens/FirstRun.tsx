import { useState } from "react";
import { useTranslation } from "react-i18next";
import { api } from "../api";
import { Toasts } from "../components/Toasts";
import { errorText } from "../errors";
import i18n from "../i18n";
import { applyTheme, useApp } from "../store";
import { CURRENCIES } from "./Preferences";

const LANGUAGES = [
  { code: "en", label: "English" },
  { code: "pt-BR", label: "Português (Brasil)" },
];
const THEMES = ["system", "light", "dark"] as const;
const currencyFor = (lang: string) => (lang.startsWith("pt") ? "BRL" : "USD");

/**
 * First-run setup, shown once on a fresh install: language, base currency, theme and whether
 * the app asks for the fingerprint. Language and theme apply as they're picked.
 */
export function FirstRun() {
  const { t } = useTranslation();
  const { settings, saveSettings, toast } = useApp();
  const [language, setLanguage] = useState(settings?.language ?? "en");
  const [currency, setCurrency] = useState(currencyFor(settings?.language ?? "en"));
  const [currencyTouched, setCurrencyTouched] = useState(false);
  const [theme, setTheme] = useState(settings?.theme ?? "system");
  const [lock, setLock] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!settings) return null;

  const pickLanguage = (code: string) => {
    setLanguage(code);
    void i18n.changeLanguage(code);
    // The currency follows the language until it's picked by hand.
    if (!currencyTouched) setCurrency(currencyFor(code));
  };

  const pickTheme = (th: string) => {
    setTheme(th);
    applyTheme(th);
  };

  const toggleLock = async (on: boolean) => {
    if (!on) return setLock(false);
    // Turning it on asks the authentication once, so it's known to work on this computer.
    try {
      await api.authenticateUser();
      setLock(true);
    } catch (e) {
      toast(errorText(e), "error");
    }
  };

  const finish = async () => {
    setBusy(true);
    await saveSettings({
      ...settings,
      language,
      baseCurrency: currency,
      // Total shown in the chosen currency, in dollars and in bitcoin.
      displayUnits: Array.from(new Set([currency, "USD", "BTC"])),
      theme,
      appLock: lock,
      onboarded: true,
    });
    setBusy(false);
  };

  return (
    <div className="first-run">
      <section className="card first-run-card" aria-labelledby="first-run-title">
        <h1 id="first-run-title">{t("firstRun.title")}</h1>
        <p className="muted">{t("firstRun.hint")}</p>

        <fieldset className="field">
          <legend>{t("prefs.language")}</legend>
          <div className="seg" role="radiogroup" aria-label={t("prefs.language")}>
            {LANGUAGES.map((l) => (
              <button
                key={l.code}
                type="button"
                role="radio"
                aria-checked={language === l.code}
                className={language === l.code ? "on" : ""}
                onClick={() => pickLanguage(l.code)}
              >
                {l.label}
              </button>
            ))}
          </div>
        </fieldset>

        <label className="field">
          <span>{t("prefs.baseCurrency")}</span>
          <select
            className="input"
            value={currency}
            onChange={(e) => {
              setCurrency(e.target.value);
              setCurrencyTouched(true);
            }}
          >
            {CURRENCIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <small className="muted">{t("firstRun.currencyHint")}</small>
        </label>

        <fieldset className="field">
          <legend>{t("prefs.theme")}</legend>
          <div className="seg" role="radiogroup" aria-label={t("prefs.theme")}>
            {THEMES.map((th) => (
              <button
                key={th}
                type="button"
                role="radio"
                aria-checked={theme === th}
                className={theme === th ? "on" : ""}
                onClick={() => pickTheme(th)}
              >
                {t(`prefs.theme${th[0].toUpperCase()}${th.slice(1)}`)}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className="field">
          <legend>{t("prefs.security")}</legend>
          <label className="check">
            <input type="checkbox" checked={lock} onChange={(e) => void toggleLock(e.target.checked)} />
            {t("prefs.appLock")}
          </label>
          <small className="muted">{t("prefs.appLockHint")}</small>
        </fieldset>

        <p className="muted small">{t("firstRun.later")}</p>
        <div className="row-actions">
          <span className="grow" />
          <button className="btn primary" disabled={busy} onClick={() => void finish()}>
            {t("firstRun.start")}
          </button>
        </div>
      </section>
      <Toasts />
    </div>
  );
}
