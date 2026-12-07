import { direction, formatPct } from "../lib/format";
import { useApp } from "../store";

/** Percent change with sign, arrow and color (never color only). */
export function Change({ value, className = "" }: { value: string | null | undefined; className?: string }) {
  const { locale } = useApp();
  return <span className={`chg ${direction(value)} ${className}`}>{formatPct(value, locale)}</span>;
}

/** Any signed text (P&L values) colored by the sign of `value`. */
export function Signed({ value, children }: { value: string | null | undefined; children: React.ReactNode }) {
  return <span className={`chg ${direction(value)}`}>{children}</span>;
}
