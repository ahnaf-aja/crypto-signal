export function fmtPrice(p: number): string {
  if (!isFinite(p)) return "-";
  if (p >= 1000)
    return p.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  if (p >= 1)
    return p.toLocaleString("en-US", { maximumFractionDigits: 4 });
  if (p >= 0.001) return p.toFixed(5).replace(/0+$/, "").replace(/\.$/, ".0");
  if (p <= 0) return p.toFixed(2);
  const d = Math.min(12, Math.ceil(-Math.log10(p)) + 3);
  return p.toFixed(d);
}

export function fmtPct(p: number): string {
  if (!isFinite(p)) return "-";
  return `${p >= 0 ? "+" : ""}${p.toFixed(2)}%`;
}

export function fmtVol(v: number): string {
  if (!isFinite(v)) return "-";
  if (v >= 1e9) return `$${(v / 1e9).toFixed(2)}B`;
  if (v >= 1e6) return `$${(v / 1e6).toFixed(2)}M`;
  if (v >= 1e3) return `$${(v / 1e3).toFixed(1)}K`;
  return `$${v.toFixed(0)}`;
}

// Presisi desimal yang wajar untuk chart berdasarkan besaran harga
export function pricePrecision(p: number): number {
  if (!isFinite(p) || p <= 0) return 2;
  if (p >= 1000) return 2;
  if (p >= 1) return 4;
  return Math.min(10, Math.ceil(-Math.log10(p)) + 3);
}
