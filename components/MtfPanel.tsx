"use client";

import { MtfResult, TfDir } from "@/lib/mtf";

function dirCls(dir: TfDir): string {
  return dir === "bull" ? "text-up" : dir === "bear" ? "text-down" : "text-slate-400";
}

function statusBadge(status: string): string {
  if (status.includes("Long")) return "bg-up/15 text-up";
  if (status.includes("Short")) return "bg-down/15 text-down";
  if (status === "Wait") return "bg-amber-500/15 text-amber-400";
  return "bg-slate-500/15 text-slate-400";
}

function signalBadge(sig: string): string {
  if (sig.includes("Long")) return "bg-up/15 text-up border-up/40";
  if (sig.includes("Short")) return "bg-down/15 text-down border-down/40";
  if (sig === "Wait" || sig === "Mixed Signal") return "bg-amber-500/15 text-amber-400 border-amber-500/40";
  return "bg-slate-500/15 text-slate-400 border-slate-500/40"; // Avoid dll
}

export default function MtfPanel({ mtf }: { mtf: MtfResult }) {
  return (
    <div className="space-y-4">
      {/* Tabel konfirmasi per timeframe */}
      <div className="overflow-x-auto rounded-xl border border-line bg-panel">
        <div className="border-b border-line px-4 py-3">
          <h3 className="font-semibold text-white">Multiple Timeframe Analysis</h3>
          <p className="text-xs text-slate-500">Entry timeframe: M15 (scalping) • konfirmasi H1 → H4 → D1</p>
        </div>
        <table className="w-full min-w-[520px] text-xs">
          <thead>
            <tr className="border-b border-line text-left uppercase tracking-wide text-slate-500">
              <th className="px-3 py-2">TF</th>
              <th className="px-3 py-2">Trend</th>
              <th className="px-3 py-2">RSI</th>
              <th className="px-3 py-2">MACD</th>
              <th className="px-3 py-2">EMA</th>
              <th className="px-3 py-2">Volume</th>
              <th className="px-3 py-2">Conf</th>
              <th className="px-3 py-2">Status</th>
            </tr>
          </thead>
          <tbody>
            {mtf.perTf.map((tf) => (
              <tr key={tf.label} className="border-b border-line/50">
                <td className="px-3 py-2 font-bold text-white">{tf.label}</td>
                <td className={`px-3 py-2 font-medium ${dirCls(tf.dir)}`}>{tf.trendLabel}</td>
                <td className="px-3 py-2 text-slate-300">
                  {tf.rsiValue.toFixed(0)}{" "}
                  <span
                    className={
                      tf.rsiLabel === "Overbought"
                        ? "text-down"
                        : tf.rsiLabel === "Oversold"
                          ? "text-up"
                          : tf.rsiLabel === "Entry Ready"
                            ? "text-accent"
                            : "text-slate-500"
                    }
                  >
                    ({tf.rsiLabel})
                  </span>
                </td>
                <td className={`px-3 py-2 ${tf.macdLabel.includes("Bullish") ? "text-up" : "text-down"}`}>
                  {tf.macdLabel}
                </td>
                <td className="px-3 py-2 text-slate-300">{tf.emaLabel}</td>
                <td
                  className={`px-3 py-2 ${
                    tf.volumeLabel === "Kuat" ? "text-up" : tf.volumeLabel === "Lemah" ? "text-down" : "text-slate-400"
                  }`}
                >
                  {tf.volumeLabel}
                </td>
                <td className="px-3 py-2 text-slate-300">{tf.confidence}%</td>
                <td className="px-3 py-2">
                  <span className={`whitespace-nowrap rounded-full px-2 py-0.5 font-medium ${statusBadge(tf.status)}`}>
                    {tf.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Kesimpulan akhir */}
      <div className="rounded-xl border border-line bg-card p-4">
        <h3 className="mb-3 font-semibold text-white">Kesimpulan Multi-Timeframe</h3>
        <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          <div>
            <p className="text-[11px] uppercase tracking-wide text-slate-500">Bias Utama</p>
            <p
              className={`font-bold ${
                mtf.bias === "LONG" ? "text-up" : mtf.bias === "SHORT" ? "text-down" : "text-amber-400"
              }`}
            >
              {mtf.bias === "NEUTRAL" ? "Neutral" : mtf.bias}
            </p>
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-wide text-slate-500">Entry TF</p>
            <p className="font-bold text-white">M15</p>
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-wide text-slate-500">Signal Strength</p>
            <p
              className={`font-bold ${
                mtf.strength === "Strong" ? "text-up" : mtf.strength === "Medium" ? "text-accent" : "text-slate-400"
              }`}
            >
              {mtf.strength}
            </p>
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-wide text-slate-500">Long / Short Score</p>
            <p className="font-bold">
              <span className="text-up">{mtf.longScore}</span>
              <span className="text-slate-500"> / </span>
              <span className="text-down">{mtf.shortScore}</span>
            </p>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-500">Rekomendasi akhir:</span>
          <span className={`rounded-full border px-3 py-1 text-sm font-bold ${signalBadge(mtf.finalSignal)}`}>
            {mtf.finalSignal}
          </span>
          <span className="text-xs text-slate-500">• Setup entry: {mtf.entryType}</span>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-slate-300">{mtf.summaryNote}</p>
      </div>
    </div>
  );
}
