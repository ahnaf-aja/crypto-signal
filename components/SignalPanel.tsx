"use client";

import { Category } from "@/lib/coins";
import { Recommendation } from "@/lib/mtf";
import { fmtPrice } from "@/lib/format";

export default function SignalPanel({
  analysis,
  category,
}: {
  analysis: Recommendation;
  category: Category;
}) {
  const a = analysis;
  const isLong = a.direction === "LONG";
  const isShort = a.direction === "SHORT";
  const isMeme = category === "meme";

  const dirCls = isLong
    ? "bg-up/10 border-up/40 text-up"
    : isShort
      ? "bg-down/10 border-down/40 text-down"
      : "bg-slate-500/10 border-slate-500/40 text-slate-300";

  return (
    <div className="space-y-4">
      {/* Peringatan meme coin */}
      {isMeme && (
        <div className="rounded-xl border border-fuchsia-500/40 bg-fuchsia-500/10 p-3 text-sm text-fuchsia-300">
          🚨 <b>Meme Coin Mode:</b> coin ini sangat volatile dan bisa pump/dump dalam hitungan
          menit tanpa alasan teknikal. Confidence dibatasi, SL dibuat lebih longgar, dan ukuran
          posisi sebaiknya jauh lebih kecil dari biasanya.
        </div>
      )}

      {/* Kartu rekomendasi utama */}
      <div className={`rounded-xl border p-4 ${dirCls}`}>
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-wider opacity-70">Rekomendasi Sinyal</p>
            <p className="text-3xl font-black">
              {isLong ? "LONG ▲" : isShort ? "SHORT ▼" : "WAIT ⏸"}
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs uppercase tracking-wider opacity-70">Confidence</p>
            <p className="text-3xl font-black">{a.confidence}%</p>
          </div>
        </div>
        {a.finalSignal && (
          <p className="mt-2 text-xs font-semibold uppercase tracking-wide opacity-80">
            {a.finalSignal}
            {a.strength && a.strength !== "—" ? ` • kekuatan sinyal: ${a.strength}` : ""} • berbasis
            multi-timeframe (M15/H1/H4/D1)
          </p>
        )}
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-black/30">
          <div
            className={`h-full ${isLong ? "bg-up" : isShort ? "bg-down" : "bg-slate-500"}`}
            style={{ width: `${a.confidence}%` }}
          />
        </div>
        {a.direction === "NEUTRAL" && (
          <p className="mt-3 text-sm opacity-90">
            Belum ada sinyal yang cukup kuat (skor {a.score}). Indikator masih saling
            bertentangan — lebih aman menunggu konfirmasi breakout/breakdown daripada memaksakan
            entry. Level di bawah adalah <i>setup tentatif</i> jika arah bullish terkonfirmasi.
          </p>
        )}
      </div>

      {/* Kartu Entry / TP / SL / RR */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <LevelCard label="Entry" value={fmtPrice(a.entry)} cls="text-accent" />
        <LevelCard label="Stop Loss" value={fmtPrice(a.sl)} cls="text-down" />
        <LevelCard label="Risk : Reward" value={`1 : ${a.rr}`} cls="text-white" />
        <LevelCard label="Take Profit 1" value={fmtPrice(a.tps[0])} cls="text-up" />
        <LevelCard label="Take Profit 2" value={fmtPrice(a.tps[1])} cls="text-up" />
        <LevelCard label="Take Profit 3" value={fmtPrice(a.tps[2])} cls="text-up" />
      </div>

      {/* Peringatan risiko */}
      {a.warnings.length > 0 && (
        <ReasonCard title="⚠️ Peringatan Risiko" borderCls="border-amber-500/40">
          {a.warnings.map((w, i) => (
            <li key={i} className="text-amber-300/90">{w}</li>
          ))}
        </ReasonCard>
      )}

      {/* Alasan sinyal */}
      <ReasonCard
        title={
          isLong
            ? "✅ Kenapa Long?"
            : isShort
              ? "🔻 Kenapa Short?"
              : "🤔 Analisa Saat Ini"
        }
        borderCls={isLong ? "border-up/40" : isShort ? "border-down/40" : "border-line"}
      >
        {a.reasons.length === 0 && <li>Belum ada faktor dominan yang searah.</li>}
        {a.reasons.map((r, i) => (
          <li key={i}>{r}</li>
        ))}
        {a.caveats.length > 0 && (
          <li className="text-slate-500">
            <span className="text-slate-400">Catatan (sinyal berlawanan):</span>{" "}
            {a.caveats.join(" ")}
          </li>
        )}
      </ReasonCard>

      {/* Alasan TP */}
      <ReasonCard title="🎯 Alasan Take Profit" borderCls="border-up/30">
        {a.tpReasons.map((r, i) => (
          <li key={i}>{r}</li>
        ))}
      </ReasonCard>

      {/* Alasan SL */}
      <ReasonCard title="🛡️ Alasan Stop Loss" borderCls="border-down/30">
        {a.slReasons.map((r, i) => (
          <li key={i}>{r}</li>
        ))}
      </ReasonCard>

      <p className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-3 text-xs leading-relaxed text-amber-300/80">
        ⚠️ <b>Disclaimer:</b> Sinyal ini dihasilkan otomatis dari indikator teknikal dan hanya
        alat bantu — <b>bukan nasihat finansial</b> dan bukan jaminan profit. Website ini tidak
        melakukan auto-trading. Selalu analisa sendiri, pakai stop loss, dan jangan
        mempertaruhkan dana yang tidak siap Anda hilangkan.
      </p>
    </div>
  );
}

function LevelCard({ label, value, cls }: { label: string; value: string; cls: string }) {
  return (
    <div className="rounded-xl border border-line bg-card p-3">
      <p className="text-[11px] uppercase tracking-wide text-slate-500">{label}</p>
      <p className={`mt-1 font-mono text-lg font-bold ${cls}`}>{value}</p>
    </div>
  );
}

function ReasonCard({
  title,
  borderCls,
  children,
}: {
  title: string;
  borderCls: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`rounded-xl border bg-card p-4 ${borderCls}`}>
      <h3 className="mb-2 font-semibold text-white">{title}</h3>
      <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-slate-300">
        {children}
      </ul>
    </div>
  );
}
