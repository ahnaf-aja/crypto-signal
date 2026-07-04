"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type Mode = "high" | "long" | "short" | "meme" | "volatile";

const BUTTONS: { mode: Mode; label: string; cls: string }[] = [
  { mode: "high", label: "🎲 Random High Probability", cls: "bg-accent text-black hover:bg-amber-400" },
  { mode: "long", label: "📈 Random Long Setup", cls: "bg-up/15 text-up hover:bg-up/25" },
  { mode: "short", label: "📉 Random Short Setup", cls: "bg-down/15 text-down hover:bg-down/25" },
  { mode: "meme", label: "🐸 Random Meme Coin", cls: "bg-fuchsia-500/15 text-fuchsia-400 hover:bg-fuchsia-500/25" },
  { mode: "volatile", label: "⚡ Random High Volatility", cls: "bg-sky-500/15 text-sky-400 hover:bg-sky-500/25" },
];

const MODE_LABEL: Record<Mode, string> = {
  high: "Random High Probability",
  long: "Random Long Setup",
  short: "Random Short Setup",
  meme: "Random Meme Coin",
  volatile: "Random High Volatility",
};

// Pilih kandidat terbaik per mode, lalu random di antara top pick — bukan acak murni
function pick(rows: any[], mode: Mode): any | null {
  let cands: any[] = [];
  switch (mode) {
    case "high":
      cands = rows.filter((r) => (r.finalSignal.startsWith("Strong") || r.finalSignal.startsWith("Medium")) && r.confidence >= 55);
      break;
    case "long":
      cands = rows.filter((r) => r.bias === "LONG" && r.confidence >= 50);
      break;
    case "short":
      cands = rows.filter((r) => r.bias === "SHORT" && r.confidence >= 50);
      break;
    case "meme":
      cands = rows.filter((r) => r.category === "meme" && r.finalSignal !== "Avoid");
      break;
    case "volatile":
      cands = rows
        .filter((r) => r.finalSignal !== "Avoid")
        .sort((a, b) => b.volatility - a.volatility)
        .slice(0, 12);
      break;
  }
  if (cands.length === 0) return null;
  // Urutkan berdasar confidence dan random dari 8 terbaik
  const top = [...cands].sort((a, b) => b.confidence - a.confidence).slice(0, 8);
  return top[Math.floor(Math.random() * top.length)];
}

export default function RandomButtons({ compact = false }: { compact?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState<Mode | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const run = async (mode: Mode) => {
    setBusy(mode);
    setMsg(null);
    try {
      const res = await fetch("/api/scan");
      const data = await res.json();
      if (!res.ok || !Array.isArray(data?.rows)) {
        setMsg(data?.error ?? "Scan market gagal. Coba lagi sebentar.");
        return;
      }
      const chosen = pick(data.rows, mode);
      if (!chosen) {
        setMsg(
          mode === "meme"
            ? "Belum ada meme coin dengan setup layak saat ini — coba refresh market nanti."
            : "Belum ada high probability setup untuk mode ini — coba refresh market nanti."
        );
        return;
      }
      router.push(
        `/coin/${chosen.symbol}?pick=${mode}&sig=${encodeURIComponent(chosen.finalSignal)}&conf=${chosen.confidence}`
      );
    } catch {
      setMsg("Gagal menghubungi scanner. Periksa koneksi lalu coba lagi.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className={compact ? "" : "rounded-xl border border-line bg-panel p-4"}>
      {!compact && (
        <div className="mb-3">
          <h2 className="font-semibold text-white">Random Coin Picker</h2>
          <p className="text-xs text-slate-500">
            Bukan acak murni — sistem scan market, hitung skor Long/Short semua coin, lalu memilih random dari
            kandidat terbaik. Scan pertama bisa memakan ±20-30 detik.
          </p>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {BUTTONS.map((b) => (
          <button
            key={b.mode}
            onClick={() => run(b.mode)}
            disabled={busy !== null}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 ${b.cls}`}
          >
            {busy === b.mode ? "⏳ Scanning market…" : b.label}
          </button>
        ))}
      </div>
      {msg && (
        <p className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
          {msg}
        </p>
      )}
    </div>
  );
}

export { MODE_LABEL };
export type { Mode as RandomMode };
