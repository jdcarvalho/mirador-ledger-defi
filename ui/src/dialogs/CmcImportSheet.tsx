import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { api } from "../api";
import type { CatalogCoin } from "../bindings/CatalogCoin";
import type { CmcChoice } from "../bindings/CmcChoice";
import type { CmcIssue } from "../bindings/CmcIssue";
import type { CmcPreview } from "../bindings/CmcPreview";
import type { CmcTokenPreview } from "../bindings/CmcTokenPreview";
import { AssetLogo } from "../components/AssetLogo";
import { Modal } from "../components/Modal";
import { errorText } from "../errors";
import { pickCsvToOpen } from "../files";
import * as D from "../lib/decimal";
import { useApp, useFmt } from "../store";

/** Prices of one token spreading more than this factor deserve a second look. */
const PRICE_SPREAD_WARN = 3;

/** `<select>` value: existing:<assetId> | coin:<coinId> | manual | skip | search */
type Pick = string;

function defaultPick(t: CmcTokenPreview): Pick {
  if (t.existingAssetId) return `existing:${t.existingAssetId}`;
  if (t.candidates.length > 0) return `coin:${t.candidates[0].id}`;
  return "manual";
}

function toChoice(symbol: string, pick: Pick): CmcChoice {
  const [kind, id] = pick.split(/:(.*)/s);
  if (kind === "existing") return { symbol, target: "existing", assetId: id, coinId: null };
  if (kind === "coin") return { symbol, target: "coin", assetId: null, coinId: id };
  if (kind === "manual") return { symbol, target: "manual", assetId: null, coinId: null };
  return { symbol, target: "skip", assetId: null, coinId: null };
}

function wideSpread(t: CmcTokenPreview): boolean {
  if (D.sign(t.priceMin) <= 0) return false;
  const ratio = D.div(t.priceMax, t.priceMin);
  return ratio !== null && D.cmp(ratio, String(PRICE_SPREAD_WARN)) > 0;
}

export function CmcImportSheet({ walletId: initialWallet }: { walletId: string | null }) {
  const { t } = useTranslation();
  const { state, closeDialog, reload, toast, navigate, openDialog } = useApp();
  const f = useFmt();
  const wallets = useMemo(() => (state?.wallets ?? []).filter((w) => !w.archived), [state]);
  const [path, setPath] = useState<string | null>(null);
  const [walletId, setWalletId] = useState<string>(
    initialWallet && wallets.some((w) => w.id === initialWallet) ? initialWallet : (wallets[0]?.id ?? ""),
  );
  const [preview, setPreview] = useState<CmcPreview | null>(null);
  const [picks, setPicks] = useState<Record<string, Pick>>({});
  const [found, setFound] = useState<Record<string, CatalogCoin[]>>({});
  const [searching, setSearching] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<CatalogCoin[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const choose = useCallback(async () => {
    const p = await pickCsvToOpen();
    if (p) setPath(p);
  }, []);

  useEffect(() => {
    if (wallets.length > 0) void choose();
    // Only when the sheet opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!path || !walletId) return;
    let alive = true;
    setPreview(null);
    setError(null);
    setSearching(null);
    api
      .previewCmcImport(path, walletId)
      .then((p) => {
        if (!alive) return;
        setPreview(p);
        setPicks(Object.fromEntries(p.tokens.map((tk) => [tk.symbol, defaultPick(tk)])));
        setFound({});
      })
      .catch((e) => alive && setError(errorText(e)));
    return () => {
      alive = false;
    };
  }, [path, walletId]);

  // Catalog search for a token the file names differently (or that has no exact match).
  useEffect(() => {
    if (!searching) return;
    let alive = true;
    const id = setTimeout(() => {
      api
        .searchCatalog(query)
        .then((r) => alive && setResults(r))
        .catch(() => alive && setResults([]));
    }, 200);
    return () => {
      alive = false;
      clearTimeout(id);
    };
  }, [searching, query]);

  const setPick = (symbol: string, value: Pick) => {
    if (value === "search") {
      setSearching(symbol);
      setQuery(symbol);
      setResults([]);
      return;
    }
    setPicks((p) => ({ ...p, [symbol]: value }));
  };

  const pickFound = (symbol: string, coin: CatalogCoin) => {
    setFound((x) => ({ ...x, [symbol]: [coin, ...(x[symbol] ?? []).filter((c) => c.id !== coin.id)] }));
    setPicks((p) => ({ ...p, [symbol]: `coin:${coin.id}` }));
    setSearching(null);
  };

  const toImport = preview
    ? preview.tokens
        .filter((tk) => (picks[tk.symbol] ?? "skip") !== "skip")
        .reduce((n, tk) => n + tk.buys + tk.sells, 0)
    : 0;

  const apply = async () => {
    if (!path || !preview?.valid || busy) return;
    setBusy(true);
    setError(null);
    try {
      const choices = preview.tokens.map((tk) => toChoice(tk.symbol, picks[tk.symbol] ?? "skip"));
      const r = await api.applyCmcImport(path, walletId, choices);
      toast(
        t("cmc.applied", { count: r.transactions, assets: r.assetsCreated, duplicates: r.duplicates }),
        "success",
      );
      navigate({ kind: "portfolio", walletId });
      await reload();
      closeDialog();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const issueText = (i: CmcIssue) => {
    const where = [i.line > 0 ? t("cmc.line", { line: i.line }) : null, i.column].filter(Boolean).join(" · ");
    const msg = t(`cmc.issue.${i.code}`, { defaultValue: i.code });
    return `${where ? `${where} — ` : ""}${msg}${i.value ? ` (“${i.value}”)` : ""}`;
  };

  if (wallets.length === 0) {
    return (
      <Modal variant="sheet" title={t("cmc.title")} onClose={closeDialog}>
        <p className="muted">{t("cmc.noWallet")}</p>
        <button className="btn primary" onClick={() => openDialog({ kind: "wallet", wallet: null })}>
          {t("empty.create")}
        </button>
      </Modal>
    );
  }

  return (
    <Modal
      variant="sheet"
      wide
      title={t("cmc.title")}
      onClose={closeDialog}
      footer={
        <>
          <span className="muted small grow">{t("io.backupNote")}</span>
          <button className="btn" onClick={closeDialog}>
            {t("common.cancel")}
          </button>
          <button
            className="btn primary"
            disabled={!preview?.valid || busy || toImport === 0}
            onClick={() => void apply()}
          >
            {busy ? t("cmc.importing") : t("cmc.apply", { count: toImport })}
          </button>
        </>
      }
    >
      <p className="muted small">{t("cmc.intro")}</p>
      <div className="field">
        <span>{t("io.file")}</span>
        <div className="row-actions">
          <code className="ellipsis grow">{path ?? "—"}</code>
          <button className="btn" onClick={() => void choose()}>
            {t("io.choose")}
          </button>
        </div>
      </div>
      <label className="field">
        <span>{t("cmc.wallet")}</span>
        <select className="input" value={walletId} onChange={(e) => setWalletId(e.target.value)}>
          {wallets.map((w) => (
            <option key={w.id} value={w.id}>
              {w.name}
            </option>
          ))}
        </select>
      </label>

      {error && (
        <p className="error-text" role="alert">
          {error}
        </p>
      )}
      {path && !preview && !error && <p className="muted">{t("common.loading")}</p>}

      {preview && !preview.valid && (
        <div className="errors-box" role="alert">
          <strong>{t("io.invalid")}</strong>
          <ul>
            {preview.errors.map((e, i) => (
              <li key={i}>{issueText(e)}</li>
            ))}
          </ul>
        </div>
      )}

      {preview?.valid && (
        <>
          <dl className="kv">
            {preview.portfolioName && (
              <>
                <dt>{t("cmc.portfolio")}</dt>
                <dd>{preview.portfolioName}</dd>
              </>
            )}
            <dt>{t("cmc.period")}</dt>
            <dd>
              {f.date(preview.firstDate, false)} – {f.date(preview.lastDate, false)}{" "}
              <span className="muted">({preview.utcOffset})</span>
            </dd>
            <dt>{t("io.transactions")}</dt>
            <dd className="num">{preview.transactions}</dd>
            {preview.ignored.length > 0 && (
              <>
                <dt>{t("cmc.ignored")}</dt>
                <dd>
                  {preview.ignored.map((g) => `${g.kind} (${g.count})`).join(", ")}{" "}
                  <span className="muted">— {t("cmc.ignoredHint")}</span>
                </dd>
              </>
            )}
          </dl>

          <table className="mini cmc-tokens">
            <thead>
              <tr>
                <th>{t("cmc.token")}</th>
                <th className="num">{t("cmc.rows")}</th>
                <th className="num">{t("cmc.net")}</th>
                <th>{t("cmc.destination")}</th>
              </tr>
            </thead>
            <tbody>
              {preview.tokens.map((tk) => {
                const pick = picks[tk.symbol] ?? "skip";
                const coins = [...(found[tk.symbol] ?? []), ...tk.candidates].filter(
                  (c, i, all) => all.findIndex((x) => x.id === c.id) === i,
                );
                const notes: string[] = [];
                if (!tk.existingAssetId && tk.candidates.length === 0) notes.push(t("cmc.notInCatalog"));
                if (tk.candidates.length > 1 && !tk.existingAssetId) notes.push(t("cmc.ambiguous"));
                if (tk.duplicates > 0 && pick.startsWith("existing:"))
                  notes.push(t("cmc.duplicates", { count: tk.duplicates }));
                if (wideSpread(tk))
                  notes.push(
                    t("cmc.priceSpread", {
                      min: f.price(tk.priceMin, preview.priceCurrency),
                      max: f.price(tk.priceMax, preview.priceCurrency),
                    }),
                  );
                return (
                  <tr key={tk.symbol}>
                    <td>
                      <strong>{tk.symbol}</strong>
                    </td>
                    <td className="num">{t("cmc.buysSells", { buys: tk.buys, sells: tk.sells })}</td>
                    <td className="num">{f.crypto(tk.netQuantity)}</td>
                    <td>
                      <select
                        className="input"
                        aria-label={t("cmc.destinationFor", { symbol: tk.symbol })}
                        value={pick}
                        onChange={(e) => setPick(tk.symbol, e.target.value)}
                      >
                        {tk.existingAssetId && (
                          <option value={`existing:${tk.existingAssetId}`}>
                            {t("cmc.toExisting", { name: tk.existingAssetName ?? tk.symbol })}
                          </option>
                        )}
                        {coins.map((c) => (
                          <option key={c.id} value={`coin:${c.id}`}>
                            {t("cmc.toCoin", {
                              name: c.name,
                              symbol: c.symbol.toUpperCase(),
                              rank: c.rank ? `#${c.rank}` : "—",
                            })}
                          </option>
                        ))}
                        <option value="search">{t("cmc.searchCoin")}</option>
                        <option value="manual">{t("cmc.toManual")}</option>
                        <option value="skip">{t("cmc.skip")}</option>
                      </select>
                      {searching === tk.symbol && (
                        <div className="cmc-search">
                          <input
                            className="input"
                            autoFocus
                            value={query}
                            placeholder={t("cmc.searchPlaceholder")}
                            onChange={(e) => setQuery(e.target.value)}
                            onKeyDown={(e) => e.key === "Escape" && (e.stopPropagation(), setSearching(null))}
                          />
                          <ul className="cmc-results">
                            {results.slice(0, 8).map((c) => (
                              <li key={c.id}>
                                <button className="link" onClick={() => pickFound(tk.symbol, c)}>
                                  <AssetLogo symbol={c.symbol} image={c.image} size={16} /> {c.name}{" "}
                                  <span className="muted">
                                    {c.symbol.toUpperCase()} {c.rank ? `#${c.rank}` : ""}
                                  </span>
                                </button>
                              </li>
                            ))}
                            {results.length === 0 && <li className="muted small">{t("cmc.noResults")}</li>}
                          </ul>
                          <button className="link small" onClick={() => setSearching(null)}>
                            {t("common.cancel")}
                          </button>
                        </div>
                      )}
                      {notes.map((n, i) => (
                        <p key={i} className="warn-text small">
                          {n}
                        </p>
                      ))}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="muted small">{t("cmc.manualHint")}</p>
        </>
      )}
    </Modal>
  );
}
