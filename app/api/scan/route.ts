import { NextResponse } from "next/server";
import { TickerRow, filterTickerRows } from "@/lib/coins";
import { Candle } from "@/lib/indicators";
import { analyzeTimeframe, combineMtf } from "@/lib/mtf";

export const dynamic = "force-dynamic";

const HOSTS = ["https://data-api.binance.vision", "https://api.binance.com"];
const SCAN_TTL = 180_000; // hasil scan di-cache 3 menit — cukup realtime, aman dari rate limit
const TOP_N = 60; // scan coin dengan volume terbesar (paling layak scalping)
const CONCURRENCY = 8;

export interface ScanRow {
  symbol: string;
  base: string;
  name: string;
  category: string;
  price: number;
  changePct: number;
  quoteVolume: number;
  volatility: number;
  m15Status: string;
  m15Dir: string;
  h1Trend: string;
  h1Dir: string;
  h4Trend: string;
  h4Dir: string;
  d1Trend: string;
  d1Dir: string;
  longScore: number;
  shortScore: number;
  finalSignal: string;
  bias: string;
  confidence: number;
}

let cache: { ts: number; data: { scannedAt: number; count: number; rows: ScanRow[] } } | null = null;
let inflight: Promise<{ scannedAt: number; count: number; rows: ScanRow[] }> | null = null;

async function fetchJson(path: string): Promise<any> {
  for (const host of HOSTS) {
    try {
      const res = await fetch(`${host}${path}`, { cache: "no-store" });
      if (res.ok) return await res.json();
    } catch {}
  }
  return null;
}

async function getKlines(symbol: string, interval: string, limit: number): Promise<Candle[] | null> {
  const rows = await fetchJson(`/api/v3/klines?symbol=${symbol}&interval=${interval}&limit=${limit}`);
  if (!Array.isArray(rows) || rows.length < 60) return null;
  return rows.map((k: any[]) => ({
    time: k[0] / 1000,
    open: +k[1],
    high: +k[2],
    low: +k[3],
    close: +k[4],
    volume: +k[5],
  }));
}

async function scanCoin(t: TickerRow): Promise<ScanRow | null> {
  const [m15C, h1C, h4C, d1C] = await Promise.all(
    ["15m", "1h", "4h", "1d"].map((iv) => getKlines(t.symbol, iv, 200))
  );
  if (!m15C || !h1C || !h4C || !d1C) return null;
  const m15 = analyzeTimeframe(m15C, t.category, "M15", true);
  const h1 = analyzeTimeframe(h1C, t.category, "H1");
  const h4 = analyzeTimeframe(h4C, t.category, "H4");
  const d1 = analyzeTimeframe(d1C, t.category, "D1");
  if (!m15 || !h1 || !h4 || !d1) return null;
  const mtf = combineMtf({ m15, h1, h4, d1, m15Candles: m15C, category: t.category });
  return {
    symbol: t.symbol,
    base: t.base,
    name: t.name,
    category: t.category,
    price: t.price,
    changePct: t.changePct,
    quoteVolume: t.quoteVolume,
    volatility: t.low > 0 ? ((t.high - t.low) / t.low) * 100 : 0,
    m15Status: m15.status,
    m15Dir: m15.dir,
    h1Trend: h1.trendLabel,
    h1Dir: h1.dir,
    h4Trend: h4.trendLabel,
    h4Dir: h4.dir,
    d1Trend: d1.trendLabel,
    d1Dir: d1.dir,
    longScore: mtf.longScore,
    shortScore: mtf.shortScore,
    finalSignal: mtf.finalSignal,
    bias: mtf.bias,
    confidence: mtf.confidence,
  };
}

async function runScan() {
  const raw = await fetchJson("/api/v3/ticker/24hr");
  if (!raw) throw new Error("ticker fetch failed");
  const tickers = filterTickerRows(raw, 400).slice(0, TOP_N);
  const rows: ScanRow[] = [];
  // Batch dengan concurrency terbatas supaya tidak menghantam rate limit Binance
  for (let i = 0; i < tickers.length; i += CONCURRENCY) {
    const batch = await Promise.all(tickers.slice(i, i + CONCURRENCY).map((t) => scanCoin(t).catch(() => null)));
    for (const r of batch) if (r) rows.push(r);
  }
  rows.sort((a, b) => b.confidence - a.confidence);
  return { scannedAt: Date.now(), count: rows.length, rows };
}

export async function GET() {
  if (cache && Date.now() - cache.ts < SCAN_TTL) return NextResponse.json(cache.data);
  if (!inflight) {
    inflight = runScan()
      .then((d) => {
        cache = { ts: Date.now(), data: d };
        inflight = null;
        return d;
      })
      .catch((e) => {
        inflight = null;
        throw e;
      });
  }
  try {
    return NextResponse.json(await inflight);
  } catch {
    if (cache) return NextResponse.json(cache.data); // hasil scan lama lebih baik daripada error
    return NextResponse.json(
      { error: "Scan market gagal — kemungkinan API dibatasi (rate limit). Coba lagi 1-2 menit lagi." },
      { status: 502 }
    );
  }
}
