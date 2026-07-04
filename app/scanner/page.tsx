"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import RandomButtons from "@/components/RandomButtons";
import { CATEGORY_LABEL } from "@/lib/coins";
import { fmtPct, fmtPrice, fmtVol } from "@/lib/format";

interface ScanRow {
  symbol: string;
  base: string;
  name: string;
  category: "major" | "altcoin" | "meme";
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

const SIGNAL_FILTERS = [
  "Semua",
  "Strong Long",
  "Strong Short",
  "Medium Long",
  "Medium Short",
  "Wait",
  "Mixed Signal",
  "Avoid",
];

function dirText(dir: string, label: string) {
  const cls = dir === "bull" ? "text-up" : dir === "bear" ? "text-down" : "text-slate-400";
  return <span className={cls}>{label}</span>;
}

function signalBadge(sig: string): string {
  if (sig.includes("Long")) return "bg-up/15 text-up";
  if (sig.includes("Short")) return "bg-down/15 text-down";
  if (sig === "Wait" || sig === "Mixed Signal") return "bg-amber-500/15 text-amber-400";
  return "bg-slate-500/15 text-slate-400";
}

export default function ScannerPage() {
  const [rows, setRows] = useState<ScanRow[] | null>(null);
  const [scannedAt, setScannedAt] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [sigFilter, setSigFilter] = useState("Semua");
  const [cat, setCat] = useState<"all" | "major" | "altcoin" | "meme">("all");
  const [query, setQuery] = useState("");

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/scan");
      const data = await res.json();
      if (!res.ok || !Array.isArray(data?.rows)) {
        setError(data?.error ?? "Scan gagal — coba lagi sebentar.");
      } else {
        setRows(data.rows);
        setScannedAt(data.scannedAt);
      }
    } catch {
      setError("Gagal menghubungi server scanner.");
    }
    setLoading(false);
  };

  useEffect(() => {
    load();
    const t = setInterval(load, 180_000); // ikuti TTL cache server
    return () => clearInterval(t);
  }, []);

  const filtered = useMemo(() => {
    if (!rows) return [];
    const q = query.trim().toUpperCase();
    return rows.filter(
      (r) =>
        (sigFilter === "Semua" || r.finalSignal === sigFilter) &&
        (cat === "all" || r.category === cat) &&
        (q === "" || r.base.includes(q) || r.name.toUpperCase().includes(q))
    );
  }, [rows, sigFilter, cat, query]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white">Signal Scanner</h1>
          <p className="text-sm text-slate-400">
            Ranking coin berdasarkan peluang setup multi-timeframe (M15 • H1 • H4 • D1), diurutkan dari
            confidence tertinggi. Scan mencakup coin dengan volume terbesar.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {scannedAt && (
            <span className="text-xs text-slate-500">
              Scan terakhir: {new Date(scannedAt).toLocaleTimeString("id-ID")}
            </span>
          )}
          <button
            onClick={load}
            disabled={loading}
            className="rounded-lg bg-card px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-line disabled:opacity-50"
          >
            {loading ? "⏳ Memindai…" : "🔄 Refresh"}
          </button>
        </div>
      </div>

      <RandomButtons compact={false} />

      {/* Filter */}
      <div className="rounded-xl border border-line bg-panel p-4">
        <div className="flex flex-wrap items-center gap-2">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari coin…"
            className="w-40 rounded-lg border border-line bg-card px-3 py-1.5 text-xs outline-none placeholder:text-slate-500 focus:border-accent"
          />
          {(["all", "major", "altcoin", "meme"] as const).map((c) => (
            <button
              key={c}
              onClick={() => setCat(c)}
              className={`rounded-full px-3 py-1 text-xs font-medium ${
                cat === c ? "bg-accent text-black" : "bg-card text-slate-400 hover:text-slate-200"
              }`}
            >
              {c === "all" ? "Semua" : CATEGORY_LABEL[c]}
            </button>
          ))}
          <span className="mx-1 hidden h-4 w-px bg-line sm:block" />
          {SIGNAL_FILTERS.map((s) => (
            <button
              key={s}
              onClick={() => setSigFilter(s)}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                sigFilter === s ? "bg-white text-black" : "bg-card text-slate-300 hover:bg-line"
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-down/40 bg-down/10 p-4 text-sm text-down">{error}</div>
      )}

      {loading && !rows && (
        <div className="flex h-48 flex-col items-center justify-center gap-2 rounded-xl border border-line bg-panel text-slate-500">
          <span className="animate-pulse">⏳ Memindai market multi-timeframe…</span>
          <span className="text-xs">Scan pertama menganalisa ±60 coin × 4 timeframe, bisa memakan 20-30 detik.</span>
        </div>
      )}

      {rows && (
        <div className="overflow-x-auto rounded-xl border border-line bg-panel">
          <table className="w-full min-w-[1150px] text-xs">
            <thead>
              <tr className="border-b border-line text-left uppercase tracking-wide text-slate-500">
                <th className="px-3 py-3">Coin</th>
                <th className="px-3 py-3 text-right">Harga</th>
                <th className="px-3 py-3 text-right">24j %</th>
                <th className="px-3 py-3 text-right">Volume</th>
                <th className="px-3 py-3 text-right">Volatilitas</th>
                <th className="px-3 py-3">M15</th>
                <th className="px-3 py-3">H1</th>
                <th className="px-3 py-3">H4</th>
                <th className="px-3 py-3">D1</th>
                <th className="px-3 py-3 text-right">Long</th>
                <th className="px-3 py-3 text-right">Short</th>
                <th className="px-3 py-3">Final Signal</th>
                <th className="px-3 py-3 text-right">Conf</th>
                <th className="px-3 py-3 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={14} className="px-4 py-8 text-center text-slate-500">
                    Tidak ada coin yang cocok dengan filter ini.
                  </td>
                </tr>
              )}
              {filtered.map((r) => (
                <tr key={r.symbol} className="border-b border-line/50 hover:bg-card/60">
                  <td className="px-3 py-2.5">
                    <Link href={`/coin/${r.symbol}`} className="flex items-center gap-1.5">
                      <span className="font-semibold text-white">{r.base}</span>
                      <span
                        className={`rounded px-1 py-0.5 text-[10px] ${
                          r.category === "meme"
                            ? "bg-fuchsia-500/15 text-fuchsia-400"
                            : r.category === "major"
                              ? "bg-sky-500/15 text-sky-400"
                              : "bg-slate-500/15 text-slate-400"
                        }`}
                      >
                        {CATEGORY_LABEL[r.category]}
                      </span>
                    </Link>
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono text-white">{fmtPrice(r.price)}</td>
                  <td className={`px-3 py-2.5 text-right font-mono ${r.changePct >= 0 ? "text-up" : "text-down"}`}>
                    {fmtPct(r.changePct)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono text-slate-300">{fmtVol(r.quoteVolume)}</td>
                  <td className="px-3 py-2.5 text-right font-mono text-slate-300">{r.volatility.toFixed(1)}%</td>
                  <td className="px-3 py-2.5">{dirText(r.m15Dir, r.m15Status)}</td>
                  <td className="px-3 py-2.5">{dirText(r.h1Dir, r.h1Trend)}</td>
                  <td className="px-3 py-2.5">{dirText(r.h4Dir, r.h4Trend)}</td>
                  <td className="px-3 py-2.5">{dirText(r.d1Dir, r.d1Trend)}</td>
                  <td className="px-3 py-2.5 text-right font-mono text-up">{r.longScore}</td>
                  <td className="px-3 py-2.5 text-right font-mono text-down">{r.shortScore}</td>
                  <td className="px-3 py-2.5">
                    <span className={`whitespace-nowrap rounded-full px-2 py-0.5 font-semibold ${signalBadge(r.finalSignal)}`}>
                      {r.finalSignal}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono font-bold text-white">{r.confidence}%</td>
                  <td className="px-3 py-2.5 text-center">
                    <Link
                      href={`/coin/${r.symbol}`}
                      className="rounded-md bg-accent/15 px-2.5 py-1 font-semibold text-accent hover:bg-accent/25"
                    >
                      Analyze
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-3 text-xs leading-relaxed text-amber-300/80">
        ⚠️ <b>Disclaimer:</b> Ranking dan sinyal di halaman ini dihasilkan otomatis dari indikator teknikal —{" "}
        <b>bukan nasihat finansial</b>. Tidak ada auto-trading. Selalu verifikasi di halaman analisa coin dan
        gunakan manajemen risiko sendiri.
      </p>
    </div>
  );
}
