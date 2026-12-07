const PALETTE = [
  "#F7931A",
  "#627EEA",
  "#26A17B",
  "#9945FF",
  "#2775CA",
  "#E84142",
  "#0033AD",
  "#F3BA2F",
  "#8247E5",
];

function colorFor(s: string): string {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return PALETTE[h % PALETTE.length];
}

/** Coin logo from the catalog, or a colored initials badge (offline / manual assets). */
export function AssetLogo({
  symbol,
  image,
  size = 22,
}: {
  symbol: string;
  image?: string | null;
  size?: number;
}) {
  if (image) return <img className="logo" src={image} alt="" width={size} height={size} loading="lazy" />;
  return (
    <span
      className="logo logo-initials"
      aria-hidden="true"
      style={{ width: size, height: size, background: colorFor(symbol), fontSize: size * 0.4 }}
    >
      {symbol.slice(0, 3).toUpperCase()}
    </span>
  );
}
