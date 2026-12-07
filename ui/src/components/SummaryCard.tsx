import { useTranslation } from "react-i18next";
import type { Summary } from "../bindings/Summary";
import * as D from "../lib/decimal";
import { direction, isFiat } from "../lib/format";
import { useFmt } from "../store";
import { Change, Signed } from "./Change";

/** Percent as a tinted pill with arrow and sign (never color alone). */
function Pill({ value }: { value: string | null | undefined }) {
  if (value === null || value === undefined) return null;
  return (
    <span className={`kpi-pill ${direction(value)}`}>
      <Change value={value} />
    </span>
  );
}

/** Headline numbers as a row of tiles: total (hero), 24h change, P&L, other units. */
export function SummaryCard({ summary }: { summary: Summary }) {
  const { t } = useTranslation();
  const f = useFmt();
  const others = summary.units.filter((u) => u.unit.toUpperCase() !== summary.currency.toUpperCase());
  const pnlPct =
    D.sign(summary.costTotal) > 0
      ? D.round(D.mul(D.div(summary.pnlTotal, summary.costTotal)!, "100"), 2)
      : null;
  return (
    <section className="kpis" aria-label={t("summary.total")}>
      <div className="kpi hero">
        <span className="kpi-label">{t("summary.total")}</span>
        <span className="kpi-value">{f.fiat(summary.total, summary.currency)}</span>
      </div>
      <div className="kpi">
        <span className="kpi-label">{t("summary.change24h")}</span>
        <span className="kpi-value">
          <Signed value={summary.change24hValue}>
            {f.signedFiat(summary.change24hValue, summary.currency)}
          </Signed>
        </span>
        <Pill value={summary.change24hPct} />
      </div>
      <div className="kpi">
        <span className="kpi-label">{t("summary.pnlTotal")}</span>
        <span className="kpi-value">
          <Signed value={summary.pnlTotal}>{f.signedFiat(summary.pnlTotal, summary.currency)}</Signed>
        </span>
        <div className="kpi-foot">
          <Pill value={pnlPct} />
          <span className="kpi-sub">
            {t("summary.cost")}: {f.fiat(summary.costTotal, summary.currency)}
          </span>
        </div>
      </div>
      {others.length > 0 && (
        <div className="kpi">
          <span className="kpi-label">{t("summary.inUnits")}</span>
          <ul className="kpi-units">
            {others.map((u) => (
              <li key={u.unit}>
                <span className="kpi-unit-value">
                  {isFiat(u.unit) ? f.fiat(u.value, u.unit) : f.crypto(u.value)}
                </span>
                <span className="kpi-unit-code">{u.unit}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {summary.unpriced.length > 0 && (
        <p className="warn-text kpis-note">{t("summary.unpriced", { list: summary.unpriced.join(", ") })}</p>
      )}
    </section>
  );
}
