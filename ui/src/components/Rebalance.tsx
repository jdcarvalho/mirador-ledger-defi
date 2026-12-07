import { useTranslation } from "react-i18next";
import { api } from "../api";
import type { CashStatus } from "../bindings/CashStatus";
import type { RebalanceView } from "../bindings/RebalanceView";
import * as D from "../lib/decimal";
import { confirmAction } from "../files";
import { useApp, useFmt } from "../store";

const clampPct = (v: string) => Math.max(0, Math.min(100, Number(v)));

/** Current cash vs target band. Widths are display-only. */
export function CashBar({ status }: { status: CashStatus }) {
  const { t } = useTranslation();
  const f = useFmt();
  const lo = clampPct(D.sub(status.targetPct, status.bandPct));
  const hi = clampPct(D.add(status.targetPct, status.bandPct));
  const cur = clampPct(status.cashPct);
  return (
    <div className="cashbar">
      <div className="cashbar-head">
        <strong>{t("cash.title")}</strong>
        <span className="num">{t("cash.current", { pct: f.num(status.cashPct, 1) })}</span>
        <span className="muted">
          {t("cash.target", { target: f.num(status.targetPct, 0), band: f.num(status.bandPct, 0) })}
        </span>
        <span className={`badge ${status.inBand ? "ok" : "warn"}`}>
          {status.inBand ? `✓ ${t("cash.inBand")}` : `! ${t("cash.outBand")}`}
        </span>
      </div>
      <div
        className="cashbar-track"
        role="meter"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={cur}
        aria-label={t("cash.title")}
      >
        <span className="band" style={{ left: `${lo}%`, width: `${hi - lo}%` }} />
        <span className="target" style={{ left: `${clampPct(status.targetPct)}%` }} />
        <span className={`fill ${status.inBand ? "ok" : "warn"}`} style={{ width: `${cur}%` }} />
      </div>
    </div>
  );
}

export function RebalanceCard({
  view,
  walletName,
  onChanged,
}: {
  view: RebalanceView;
  walletName: string;
  onChanged: () => void;
}) {
  const { t } = useTranslation();
  const { run } = useApp();
  const f = useFmt();
  const s = view.suggestion;
  if (!s || view.dismissed) return null;
  const min = D.sub(s.status.targetPct, s.status.bandPct);
  const max = D.add(s.status.targetPct, s.status.bandPct);
  const act = async (fn: () => Promise<unknown>, msg: string) => {
    if ((await run(fn, msg)) !== undefined) onChanged();
  };
  return (
    <section className={`card rebalance ${s.action}`} aria-label={t("rebalance.title")}>
      <h3 className="card-title">
        {t("rebalance.title")} · {walletName}
      </h3>
      <p className="rebalance-headline">
        <strong className={s.action === "sell" ? "down" : "up"}>
          {s.action === "sell"
            ? t("rebalance.sell", { amount: f.fiat(s.amount) })
            : t("rebalance.buy", { amount: f.fiat(s.amount) })}
        </strong>
      </p>
      <p className="muted">
        {t("rebalance.explanation", {
          pct: f.num(s.status.cashPct, 1),
          min: f.num(min, 0),
          max: f.num(max, 0),
        })}
      </p>
      {s.legs.length === 0 ? (
        <p className="warn-text">{t("rebalance.noLegs")}</p>
      ) : (
        <table className="mini">
          <tbody>
            {s.legs.map((l) => (
              <tr key={l.assetId}>
                <td>{l.symbol}</td>
                <td className="num">
                  {f.crypto(l.quantity)} {l.symbol}
                </td>
                <td className="num">{f.fiat(l.value)}</td>
                <td className="num muted">
                  {l.newAvgCost ? t("rebalance.newAvg", { value: f.price(l.newAvgCost) }) : ""}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <div className="row-actions">
        <button
          className="btn primary"
          disabled={!s.legs.length}
          onClick={async () => {
            if (!(await confirmAction(t("rebalance.registerConfirm", { count: s.legs.length })))) return;
            void act(() => api.applyRebalance(view.walletId), t("rebalance.registered"));
          }}
        >
          {t("rebalance.register")}
        </button>
        <button
          className="btn"
          onClick={() =>
            void act(() => api.dismissRebalance(view.walletId, "ignore"), t("rebalance.dismissed"))
          }
        >
          {t("rebalance.ignore")}
        </button>
        <button
          className="btn"
          onClick={() =>
            void act(() => api.dismissRebalance(view.walletId, "postpone"), t("rebalance.dismissed"))
          }
        >
          {t("rebalance.postpone")}
        </button>
      </div>
    </section>
  );
}
