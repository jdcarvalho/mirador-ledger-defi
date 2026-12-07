import { useState } from "react";
import { useTranslation } from "react-i18next";

const SUGGESTED = ["BRL", "USD", "BTC", "ETH"];

/** Editable list of display units (BTC, ETH, USD, BRL + free text). */
export function UnitChips({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const { t } = useTranslation();
  const [text, setText] = useState("");
  const add = (u: string) => {
    const code = u.trim().toUpperCase();
    if (/^[A-Z0-9]{2,12}$/.test(code) && !value.includes(code)) onChange([...value, code]);
    setText("");
  };
  return (
    <div className="chips">
      {value.map((u) => (
        <span key={u} className="chip on">
          {u}
          <button
            type="button"
            className="chip-x"
            aria-label={`${t("common.remove")} ${u}`}
            onClick={() => onChange(value.filter((x) => x !== u))}
          >
            ✕
          </button>
        </span>
      ))}
      {SUGGESTED.filter((s) => !value.includes(s)).map((s) => (
        <button type="button" key={s} className="chip ghost" onClick={() => add(s)}>
          + {s}
        </button>
      ))}
      <input
        className="input chip-input"
        value={text}
        placeholder={t("prefs.addUnit")}
        aria-label={t("prefs.addUnit")}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            add(text);
          }
        }}
        onBlur={() => text && add(text)}
      />
    </div>
  );
}
