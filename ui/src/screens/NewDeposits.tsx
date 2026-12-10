import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { api } from "../api";
import type { Classification } from "../bindings/Classification";
import type { DefiEvent } from "../bindings/DefiEvent";
import { errorText } from "../errors";
import { useApp, useFmt } from "../store";
import { EXPENSE_REASONS, reserveSymbol, SourceWalletSelect } from "./DefiPosition";

export function NewDeposits() {
  const { t } = useTranslation();
  const { state, version, reload, toast, navigate } = useApp();
  const f = useFmt();
  const [events, setEvents] = useState<DefiEvent[] | null>(null);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [sources, setSources] = useState<Record<string, string | null>>({});

  useEffect(() => {
    let alive = true;
    api
      .listNewDeposits()
      .then((e) => alive && setEvents(e))
      .catch((e) => toast(errorText(e), "error"));
    return () => {
      alive = false;
    };
  }, [version, toast]);

  const mark = async (e: DefiEvent, classification: Classification, reason: string | null = null) => {
    try {
      await api.classifyEvent({
        eventId: e.id,
        classification,
        reason,
        note: e.note,
        destinationWalletId: e.destinationWalletId,
        sourceWalletId: classification === "own_capital" ? sourceOf(e) : null,
      });
      await reload();
    } catch (err) {
      toast(errorText(err), "error");
    }
  };

  // Default source: the only wallet holding the coin, if there is exactly one.
  const sourceOf = (e: DefiEvent): string | null => {
    if (e.id in sources) return sources[e.id];
    const sym = reserveSymbol(e.asset);
    const holders = new Set((state?.assets ?? []).filter((a) => a.symbol === sym).map((a) => a.walletId));
    const active = (state?.wallets ?? []).filter((w) => !w.archived && holders.has(w.id));
    return active.length === 1 ? active[0].id : null;
  };

  const accountName = (id: string) => state?.defiAccounts.find((a) => a.id === id)?.label ?? id;

  return (
    <div className="deposits">
      <h2>{t("deposits.title")}</h2>
      <p className="muted">{t("deposits.hint")}</p>
      {events === null ? (
        <p className="muted">{t("common.loading")}</p>
      ) : events.length === 0 ? (
        <p className="empty-row">{t("deposits.empty")}</p>
      ) : (
        <section className="card">
          <table className="mini">
            <thead>
              <tr>
                <th>{t("defi.date")}</th>
                <th>{t("deposits.account")}</th>
                <th>{t("defi.type")}</th>
                <th className="num">{t("defi.amount")}</th>
                <th className="num">{t("defi.valueAtDate")}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {events.map((e) => (
                <tr key={e.id}>
                  <td>{f.date(e.date)}</td>
                  <td>
                    <button
                      className="link"
                      onClick={() => navigate({ kind: "defi", accountId: e.accountId })}
                    >
                      {accountName(e.accountId)}
                    </button>{" "}
                    <span className="muted">({t(`defi.chainNames.${e.chain}`, e.chain)})</span>
                  </td>
                  <td>{t(`defi.eventTypes.${e.type}`)}</td>
                  <td className="num">
                    {f.crypto(e.amount)} {e.asset}
                  </td>
                  <td className="num">{e.valueUsdAtDate ? f.fiat(e.valueUsdAtDate, "USD") : "—"}</td>
                  <td className="actions-cell">
                    <div className="row-actions">
                      {e.type === "supply" ? (
                        <>
                          <SourceWalletSelect
                            asset={e.asset}
                            value={sourceOf(e)}
                            onChange={(w) => setSources((s) => ({ ...s, [e.id]: w }))}
                          />
                          <button className="btn primary small" onClick={() => void mark(e, "own_capital")}>
                            ✓ {t("deposits.markOwn")}
                          </button>
                          <button className="btn small" onClick={() => void mark(e, "leverage")}>
                            {t("deposits.keepLeverage")}
                          </button>
                        </>
                      ) : (
                        <>
                          <button className="btn small" onClick={() => void mark(e, "leverage")}>
                            {t("deposits.keepLeverage")}
                          </button>
                          <select
                            className="input small"
                            aria-label={t("defi.reason")}
                            value={reasons[e.id] ?? ""}
                            onChange={(ev) => setReasons((r) => ({ ...r, [e.id]: ev.target.value }))}
                          >
                            <option value="">{t("defi.reason")}…</option>
                            {EXPENSE_REASONS.map((r) => (
                              <option key={r} value={r}>
                                {t(`defi.reasons.${r}`)}
                              </option>
                            ))}
                          </select>
                          <button
                            className="btn small"
                            disabled={!reasons[e.id]}
                            title={reasons[e.id] ? undefined : t("defi.reasonRequired")}
                            onClick={() => void mark(e, "expense", reasons[e.id])}
                          >
                            {t("deposits.markExpense")}
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}
