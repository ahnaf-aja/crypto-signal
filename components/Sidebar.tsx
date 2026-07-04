"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { CATEGORY_LABEL, Category } from "@/lib/coins";
import { fmtPct, fmtPrice } from "@/lib/format";
import { useMarket } from "./MarketProvider";

const FILTERS: { id: Category | "all"; label: string }[] = [
  { id: "all", label: "Semua" },
  { id: "major", label: "Major" },
  { id: "altcoin", label: "Altcoin" },
  { id: "meme", label: "Meme" },
];

export default function Sidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { tickers, connected } = useMarket();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Category | "all">("all");
  const pathname = usePathname();
  const router = useRouter();

  // Tanpa query: top 40 volume. Dengan query: cari di seluruh universe (600 coin).
  const coins = useMemo(() => {
    const q = query.trim().toUpperCase();
    const all = Object.values(tickers).filter(
      (t) =>
        (filter === "all" || t.category === filter) &&
        (q === "" || t.base.includes(q) || t.name.toUpperCase().includes(q))
    );
    all.sort((a, b) => b.quoteVolume - a.quoteVolume);
    return all.slice(0, q === "" ? 40 : 50);
  }, [tickers, query, filter]);

  // Simbol bebas yang diketik user tapi tidak ada di universe
  const customSymbol = useMemo(() => {
    const q = query.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (q.length < 2 || coins.length > 0) return null;
    return q.endsWith("USDT") ? q : `${q}USDT`;
  }, [query, coins]);

  const goCustom = () => {
    if (!customSymbol) return;
    router.push(`/coin/${customSymbol}`);
    setQuery("");
    onClose();
  };

  return (
    <>
      {open && <div className="fixed inset-0 z-40 bg-black/60 lg:hidden" onClick={onClose} />}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-line bg-panel transition-transform lg:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between border-b border-line px-4 py-4">
          <Link href="/" onClick={onClose} className="text-xl font-bold text-white">
            Crypto<span className="text-accent">Signal</span>
          </Link>
          <span className={`flex items-center gap-1.5 text-xs ${connected ? "text-up" : "text-slate-500"}`}>
            <span className={`h-2 w-2 rounded-full ${connected ? "bg-up animate-pulse" : "bg-slate-600"}`} />
            {connected ? "Live" : "Offline"}
          </span>
        </div>

        {/* Navigasi */}
        <div className="flex gap-1.5 border-b border-line p-3">
          <Link
            href="/"
            onClick={onClose}
            className={`flex-1 rounded-lg px-3 py-1.5 text-center text-xs font-semibold ${
              pathname === "/" ? "bg-accent text-black" : "bg-card text-slate-300 hover:bg-line"
            }`}
          >
            📊 Dashboard
          </Link>
          <Link
            href="/scanner"
            onClick={onClose}
            className={`flex-1 rounded-lg px-3 py-1.5 text-center text-xs font-semibold ${
              pathname === "/scanner" ? "bg-accent text-black" : "bg-card text-slate-300 hover:bg-line"
            }`}
          >
            🔎 Scanner
          </Link>
        </div>

        <div className="space-y-3 border-b border-line p-3">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && goCustom()}
            placeholder="Cari 600+ coin… (mis. PENGU)"
            className="w-full rounded-lg border border-line bg-card px-3 py-2 text-sm outline-none placeholder:text-slate-500 focus:border-accent"
          />
          <div className="flex gap-1.5">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                onClick={() => setFilter(f.id)}
                className={`flex-1 rounded-md px-2 py-1 text-xs font-medium transition-colors ${
                  filter === f.id ? "bg-accent text-black" : "bg-card text-slate-400 hover:text-slate-200"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto p-2">
          {customSymbol && (
            <button
              onClick={goCustom}
              className="mb-2 w-full rounded-lg border border-dashed border-accent/50 px-3 py-2 text-left text-sm text-accent hover:bg-accent/10"
            >
              🔍 Analisa {customSymbol}
            </button>
          )}
          {coins.length === 0 && !customSymbol && (
            <p className="px-3 py-4 text-xs text-slate-500">Memuat daftar coin…</p>
          )}
          {coins.map((t) => {
            const active = pathname === `/coin/${t.symbol}`;
            const up = t.changePct >= 0;
            return (
              <Link
                key={t.symbol}
                href={`/coin/${t.symbol}`}
                onClick={onClose}
                className={`flex items-center justify-between rounded-lg px-3 py-2 text-sm transition-colors ${
                  active ? "bg-card ring-1 ring-accent/40" : "hover:bg-card"
                }`}
              >
                <span className="flex items-center gap-2">
                  <span className="font-semibold text-white">{t.base}</span>
                  <span
                    className={`rounded px-1 py-0.5 text-[10px] ${
                      t.category === "meme"
                        ? "bg-fuchsia-500/15 text-fuchsia-400"
                        : t.category === "major"
                          ? "bg-sky-500/15 text-sky-400"
                          : "bg-slate-500/15 text-slate-400"
                    }`}
                  >
                    {CATEGORY_LABEL[t.category]}
                  </span>
                </span>
                <span className="text-right">
                  <span className="block text-xs text-slate-300">{fmtPrice(t.price)}</span>
                  <span className={`block text-[11px] ${up ? "text-up" : "text-down"}`}>
                    {fmtPct(t.changePct)}
                  </span>
                </span>
              </Link>
            );
          })}
        </nav>

        <p className="border-t border-line p-3 text-[10px] leading-relaxed text-slate-500">
          ⚠️ Bukan nasihat finansial. Analisa otomatis hanya alat bantu — selalu DYOR & gunakan manajemen
          risiko.
        </p>
      </aside>
    </>
  );
}
