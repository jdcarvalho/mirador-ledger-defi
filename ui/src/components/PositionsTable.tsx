import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  useReactTable,
  type SortingFn,
  type SortingState,
} from "@tanstack/react-table";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { PositionRow } from "../bindings/PositionRow";
import * as D from "../lib/decimal";
import { useApp, useFmt } from "../store";
import { AssetLogo } from "./AssetLogo";
import { Change, Signed } from "./Change";

const col = createColumnHelper<PositionRow>();

/** Sorts decimal strings exactly; nulls always last. */
const decSort =
  (get: (r: PositionRow) => string | null): SortingFn<PositionRow> =>
  (a, b) => {
    const x = get(a.original);
    const y = get(b.original);
    if (x == null && y == null) return 0;
    if (x == null) return -1;
    if (y == null) return 1;
    return D.cmp(x, y);
  };

type Flash = Record<string, "up" | "down">;

export function PositionsTable({ rows, onOpen }: { rows: PositionRow[]; onOpen: (r: PositionRow) => void }) {
  const { t } = useTranslation();
  const { settings, saveSettings } = useApp();
  const f = useFmt();
  const [sorting, setSorting] = useState<SortingState>([{ id: "value", desc: true }]);
  const [filter, setFilter] = useState("");
  const hideSmall = settings?.hideSmallBalances ?? false;
  const threshold = settings?.smallBalanceThreshold ?? "1";

  // Prices that changed since the previous render flash green/red for 1 s.
  const prev = useRef<Record<string, string | null>>({});
  const [flash, setFlash] = useState<Flash>({});
  useEffect(() => {
    const next: Flash = {};
    for (const r of rows) {
      const p = prev.current[r.key];
      if (p && r.price && p !== r.price) next[r.key] = D.cmp(r.price, p) > 0 ? "up" : "down";
      prev.current[r.key] = r.price;
    }
    if (Object.keys(next).length === 0) return;
    setFlash(next);
    const id = setTimeout(() => setFlash({}), 1000);
    return () => clearTimeout(id);
  }, [rows]);

  const data = useMemo(
    () =>
      hideSmall
        ? rows.filter((r) => r.isDebt || r.value == null || D.cmp(D.abs(r.value), threshold) >= 0)
        : rows,
    [rows, hideSmall, threshold],
  );

  const columns = useMemo(
    () => [
      col.accessor((r) => `${r.symbol} ${r.name}`, {
        id: "asset",
        header: t("table.asset"),
        sortingFn: (a, b) => a.original.symbol.localeCompare(b.original.symbol),
        cell: ({ row: { original: r } }) => (
          <div className="asset-cell">
            <AssetLogo symbol={r.symbol} image={r.image} />
            <span className="sym">{r.symbol}</span>
            <span className="name muted ellipsis">{r.name}</span>
            {r.source === "aave" && <span className="badge aave">{t("table.aave")}</span>}
            {r.isDebt && <span className="badge debt">{t("table.debt")}</span>}
            {r.isCash && <span className="badge subtle">{t("table.cash")}</span>}
          </div>
        ),
      }),
      col.accessor("price", {
        header: t("table.price"),
        sortingFn: decSort((r) => r.price),
        cell: ({ row: { original: r } }) => (
          <span className={`num price-cell flash-${flash[r.key] ?? "none"}`}>
            {f.price(r.price)}
            {r.priceStale && (
              <span className="badge warn" title={t("table.stale", { date: f.date(r.priceFetchedAt) })}>
                ⏱
              </span>
            )}
          </span>
        ),
      }),
      col.accessor("change1h", {
        header: t("table.h1"),
        sortingFn: decSort((r) => r.change1h),
        cell: (c) => <Change value={c.getValue()} />,
      }),
      col.accessor("change24h", {
        header: t("table.h24"),
        sortingFn: decSort((r) => r.change24h),
        cell: (c) => <Change value={c.getValue()} />,
      }),
      col.accessor("change7d", {
        header: t("table.d7"),
        sortingFn: decSort((r) => r.change7d),
        cell: (c) => <Change value={c.getValue()} />,
      }),
      col.accessor("quantity", {
        header: t("table.quantity"),
        sortingFn: decSort((r) => r.quantity),
        cell: ({ row: { original: r } }) => (
          <span className="num">
            {f.crypto(r.quantity)} <span className="muted">{r.symbol}</span>
          </span>
        ),
      }),
      col.accessor("value", {
        header: t("table.value"),
        sortingFn: decSort((r) => r.value),
        cell: ({ row: { original: r } }) => (
          <span className={`num ${r.isDebt ? "down" : ""}`}>{f.fiat(r.value)}</span>
        ),
      }),
      col.accessor("pct", {
        header: t("table.pct"),
        sortingFn: decSort((r) => r.pct),
        cell: ({ row: { original: r } }) => (
          <div className="pct-cell">
            <span className="num">{f.share(r.pct)}</span>
            {r.pct && D.sign(r.pct) > 0 && (
              <span className="bar" aria-hidden="true">
                <span style={{ width: `${Math.min(100, Number(r.pct))}%` }} />
              </span>
            )}
          </div>
        ),
      }),
      col.accessor("avgCost", {
        header: t("table.avgCost"),
        sortingFn: decSort((r) => r.avgCost),
        cell: ({ row: { original: r } }) =>
          r.source === "aave" ? (
            <span className="muted">—</span>
          ) : (
            <span className="num">
              {f.privacy ? "••••" : f.price(r.avgCost)}
              {r.hasEstimates && (
                <span className="badge est" title={t("table.estimatedHint")}>
                  {t("table.estimated")}
                </span>
              )}
            </span>
          ),
      }),
      col.accessor("unrealizedPnl", {
        id: "pnl",
        header: t("table.pnl"),
        sortingFn: decSort((r) => r.unrealizedPnl),
        cell: ({ row: { original: r } }) =>
          r.unrealizedPnl == null ? (
            <span className="muted">—</span>
          ) : (
            <span className="num pnl">
              <Signed value={r.unrealizedPnl}>{f.signedFiat(r.unrealizedPnl)}</Signed>
              <Change value={r.pnlPct} className="small" />
              {r.incomplete && (
                <span className="badge warn" title={t("table.incomplete")}>
                  !
                </span>
              )}
            </span>
          ),
      }),
    ],
    [t, f, flash],
  );

  const table = useReactTable({
    data,
    columns,
    state: { sorting, globalFilter: filter },
    onSortingChange: setSorting,
    onGlobalFilterChange: setFilter,
    globalFilterFn: (row, _id, value: string) =>
      `${row.original.symbol} ${row.original.name}`.toLowerCase().includes(value.toLowerCase()),
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getRowId: (r) => r.key,
  });

  return (
    <section className="card table-card">
      <div className="table-tools">
        <input
          type="search"
          className="input"
          placeholder={t("table.filter")}
          aria-label={t("table.filter")}
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
        <label className="check">
          <input
            type="checkbox"
            checked={hideSmall}
            onChange={(e) =>
              settings && void saveSettings({ ...settings, hideSmallBalances: e.target.checked })
            }
          />
          {t("table.hideSmall")}
        </label>
      </div>
      <div className="table-scroll">
        <table className="positions" aria-label={t("table.label")}>
          <thead>
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id}>
                {hg.headers.map((h) => {
                  const sorted = h.column.getIsSorted();
                  const canSort = h.column.getCanSort();
                  return (
                    <th
                      key={h.id}
                      className={`col-${h.column.id}`}
                      aria-sort={sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : "none"}
                    >
                      {canSort ? (
                        <button
                          className="th-btn"
                          onClick={h.column.getToggleSortingHandler()}
                          aria-label={t("table.sortBy", { col: String(h.column.columnDef.header) })}
                        >
                          {flexRender(h.column.columnDef.header, h.getContext())}
                          <span aria-hidden="true">
                            {sorted === "asc" ? " ▲" : sorted === "desc" ? " ▼" : ""}
                          </span>
                        </button>
                      ) : (
                        flexRender(h.column.columnDef.header, h.getContext())
                      )}
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.map((row) => (
              <tr
                key={row.id}
                className={`${row.original.isDebt ? "debt-row" : ""} ${row.original.source === "wallet" ? "clickable" : ""}`}
                onClick={() => row.original.source === "wallet" && onOpen(row.original)}
                onKeyDown={(e) =>
                  e.key === "Enter" && row.original.source === "wallet" && onOpen(row.original)
                }
                tabIndex={row.original.source === "wallet" ? 0 : -1}
              >
                {row.getVisibleCells().map((c) => (
                  <td key={c.id} className={`col-${c.column.id}`}>
                    {flexRender(c.column.columnDef.cell, c.getContext())}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && <p className="empty-row">{t("table.empty")}</p>}
        {rows.length > 0 && table.getRowModel().rows.length === 0 && (
          <p className="empty-row">{t("table.noResults")}</p>
        )}
      </div>
    </section>
  );
}
