"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useMarket, Ticker } from "@/components/MarketProvider";
import RandomButtons from "@/components/RandomButtons";
import { CATEGORY_LABEL, Category } from "@/lib/coins";
import { fmtPct, fmtPrice, fmtVol } from "@/lib/format";

type Mode =
  | "all"
  | "volume"
  | "gainer"
  | "loser"
  | "breakout"
  | "breakdown"
  | "volatile"
  | "meme"
  | "momentum";

const MODES: { id: Mode; label: string; desc: string }[] = [
  { id: "all", label: "Semua Coin", desc: "Seluruh pair USDT aktif, diurutkan berdasarkan volume" },
  { id: "volume", label: "Top Volume", desc: "Volume 24 jam terbesar" },
  { id: "gainer", label: "Top Gainer", desc: "Kenaikan harga 24 jam terbesar" },
  { id: "loser", label: "Top Loser", desc: "Penurunan harga 24 jam terbesar" },
  { id: "breakout", label: "Breakout", desc: "Harga menempel di high 24 jam" },
  { id: "breakdown", label: "Breakdown", desc: "Harga menempel di low 24 jam" },
  { id: "volatile", label: "Volatilitas Tinggi", desc: "Rentang high-low 24 jam terlebar" },
  { id: "meme", label: "Meme Ramai", desc: "Meme coin dengan volume terbesar" },
  { id: "momentum", label: "Momentum Kuat", desc: "Naik kencang + volume besar" },
];

const PAGE_SIZE = 25;

function trendOf(t: Ticker): { label: string; cls: string } {
  if (t.changePct > 2) return { label: "Bullish", cls: "bg-up/15 text-up" };
  if (t.changePct < -2) return { label: "Bearish", cls: "bg-down/15 text-down" };
  return { label: "Sideways", cls: "bg-slate-500/15 text-slate-400" };
}

export default function DashboardPage() {
  const { tickers } = useMarket();
  const [mode, setMode] = useState<Mode>("all");
  const [cat, setCat] = useState<Category | "all">("all");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);

  useEffect(() => setPage(0), [mode, cat, query]);

  const all = useMemo(() => Object.values(tickers), [tickers]);

  const rows = useMemo<Ticker[]>(() => {
    const q = query.trim().toUpperCase();
    let list = all.filter(
      (t) =>
        (cat === "all" || t.category === cat) &&
        (q === "" || t.base.includes(q) || t.name.toUpperCase().includes(q))
    );
    const volat = (t: Ticker) => (t.low > 0 ? ((t.high - t.low) / t.low) * 100 : 0);
    switch (mode) {
      case "volume":
        return list.sort((a, b) => b.quoteVolume - a.quoteVolume);
      case "gainer":
        return list.sort((a, b) => b.changePct - a.changePct);
      case "loser":
        return list.sort((a, b) => a.changePct - b.changePct);
      case "breakout":
        return list
          .filter((t) => t.price >= t.high * 0.995 && t.changePct > 0)
          .sort((a, b) => b.changePct - a.changePct);
      case "breakdown":
        return list
          .filter((t) => t.price <= t.low * 1.005 && t.changePct < 0)
          .sort((a, b) => a.changePct - b.changePct);
      case "volatile":
        return list.sort((a, b) => volat(b) - volat(a));
      case "meme":
        return list.filter((t) => t.category === "meme").sort((a, b) => b.quoteVolume - a.quoteVolume);
      case "momentum":
        return list
          .filter((t) => t.changePct > 3)
          .sort(
            (a, b) =>
              b.changePct * Math.log10(b.quoteVolume + 10) - a.changePct * Math.log10(a.quoteVolume + 10)
          );
      default:
        return list.sort((a, b) => b.quoteVolume - a.quoteVolume);
    }
  }, [all, mode, cat, query]);

  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const pageRows = rows.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  const stats = useMemo(() => {
    const liquid = all.filter((t) => t.quoteVolume > 3_000_000);
    const bullish = all.filter((t) => t.changePct > 2).length;
    const bearish = all.filter((t) => t.changePct < -2).length;
    const totalVol = all.reduce((s, t) => s + t.quoteVolume, 0);
    const top = [...liquid].sort((a, b) => b.changePct - a.changePct)[0];
    return { bullish, bearish, totalVol, top, count: all.length };
  }, [all]);

  const activeMode = MODES.find((m) => m.id === mode)!;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-white">Market Dashboard</h1>
        <p className="text-sm text-slate-400">
          {stats.count > 0 ? `${stats.count} pair USDT aktif` : "Memuat market"} • data realtime Binance •
          klik coin untuk analisa multi-timeframe & sinyal trading
        </p>
      </div>

      {/* Kartu statistik */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Coin Bullish (24j)" value={`${stats.bullish}`} valueCls="text-up" />
        <StatCard label="Coin Bearish (24j)" value={`${stats.bearish}`} valueCls="text-down" />
        <StatCard label="Total Volume 24j" value={fmtVol(stats.totalVol)} valueCls="text-white" />
        <StatCard
          label="Top Gainer (likuid)"
          value={stats.top ? `${stats.top.base} ${fmtPct(stats.top.changePct)}` : "…"}
          valueCls="text-up"
        />
      </div>

      {/* Random coin picker + link scanner */}
      <div className="grid gap-3 lg:grid-cols-[1fr_260px]">
        <RandomButtons />
        <Link
          href="/scanner"
          className="flex flex-col justify-center rounded-xl border border-accent/40 bg-accent/10 p-4 transition-colors hover:bg-accent/20"
        >
          <span className="font-semibold text-accent">🔎 Signal Scanner →</span>
          <span className="mt-1 text-xs text-slate-400">
            Ranking coin berdasarkan peluang setup multi-timeframe (M15/H1/H4/D1)
          </span>
        </Link>
      </div>

      {/* Screener */}
      <div className="rounded-xl border border-line bg-panel p-4">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="mr-2 font-semibold text-white">Coin Screener</h2>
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
              {c === "all" ? "Semua Kategori" : CATEGORY_LABEL[c]}
            </button>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {MODES.map((m) => (
            <button
              key={m.id}
              onClick={() => setMode(m.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                mode === m.id ? "bg-white text-black" : "bg-card text-slate-300 hover:bg-line"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-slate-500">
          {activeMode.desc} • {rows.length} coin cocok
        </p>
      </div>

      {/* Tabel market */}
      <div className="overflow-x-auto rounded-xl border border-line bg-panel">
        <table className="w-full min-w-[760px] text-sm">
          <thead>
            <tr className="border-b border-line text-left text-xs uppercase tracking-wide text-slate-500">
              <th className="px-4 py-3">Coin</th>
              <th className="px-4 py-3 text-right">Harga</th>
              <th className="px-4 py-3 text-right">24j %</th>
              <th className="px-4 py-3 text-right">Volume 24j</th>
              <th className="px-4 py-3 text-right">High / Low 24j</th>
              <th className="px-4 py-3 text-center">Trend</th>
              <th className="px-4 py-3 text-center">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {pageRows.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                  {all.length === 0 ? "Memuat data market…" : "Tidak ada coin yang cocok dengan filter ini."}
                </td>
              </tr>
            )}
            {pageRows.map((t) => {
              const up = t.changePct >= 0;
              const trend = trendOf(t);
              return (
                <tr key={t.symbol} className="border-b border-line/50 hover:bg-card/60">
                  <td className="px-4 py-3">
                    <Link href={`/coin/${t.symbol}`} className="flex items-center gap-2">
                      <span className="font-semibold text-white">{t.base}</span>
                      {t.name !== t.base && (
                        <span className="hidden text-xs text-slate-500 sm:inline">{t.name}</span>
                      )}
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] ${
                          t.category === "meme"
                            ? "bg-fuchsia-500/15 text-fuchsia-400"
                            : t.category === "major"
                              ? "bg-sky-500/15 text-sky-400"
                              : "bg-slate-500/15 text-slate-400"
                        }`}
                      >
                        {CATEGORY_LABEL[t.category]}
                      </span>
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-white">{fmtPrice(t.price)}</td>
                  <td className={`px-4 py-3 text-right font-mono ${up ? "text-up" : "text-down"}`}>
                    {fmtPct(t.changePct)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-slate-300">{fmtVol(t.quoteVolume)}</td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-slate-400">
                    <span className="text-up">{fmtPrice(t.high)}</span>
                    {" / "}
                    <span className="text-down">{fmtPrice(t.low)}</span>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${trend.cls}`}>
                      {trend.label}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <Link
                      href={`/coin/${t.symbol}`}
                      className="rounded-md bg-accent/15 px-3 py-1 text-xs font-semibold text-accent hover:bg-accent/25"
                    >
                      Analisa
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {pageCount > 1 && (
        <div className="flex items-center justify-center gap-3">
          <button
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            disabled={page === 0}
            className="rounded-lg bg-card px-4 py-1.5 text-xs font-semibold text-slate-200 hover:bg-line disabled:opacity-40"
          >
            ← Sebelumnya
          </button>
          <span className="text-xs text-slate-500">
            Halaman {page + 1} / {pageCount}
          </span>
          <button
            onClick={() => setPage((p) => Math.min(pageCount - 1, p + 1))}
            disabled={page >= pageCount - 1}
            className="rounded-lg bg-card px-4 py-1.5 text-xs font-semibold text-slate-200 hover:bg-line disabled:opacity-40"
          >
            Berikutnya →
          </button>
        </div>
      )}

      <p className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-3 text-xs leading-relaxed text-amber-300/80">
        ⚠️ <b>Disclaimer:</b> Semua analisa dan sinyal di website ini dihasilkan otomatis dari indikator
        teknikal dan hanya alat bantu edukasi — <b>bukan nasihat finansial</b>. Tidak ada auto-trading. Selalu
        lakukan analisa sendiri (DYOR) dan gunakan manajemen risiko yang ketat.
      </p>
    </div>
  );
}

function StatCard({ label, value, valueCls }: { label: string; value: string; valueCls: string }) {
  return (
    <div className="rounded-xl border border-line bg-panel p-4">
      <p className="text-xs text-slate-500">{label}</p>
      <p className={`mt-1 truncate text-lg font-bold ${valueCls}`}>{value}</p>
    </div>
  );
}
