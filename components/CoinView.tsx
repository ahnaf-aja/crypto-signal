"use client";

import { useEffect, useMemo, useState } from "react";
import { useKlines } from "@/hooks/useKlines";
import { useMtf } from "@/hooks/useMtf";
import { buildAnalysis } from "@/lib/analysis";
import { CATEGORY_LABEL, coinInfo } from "@/lib/coins";
import { fmtPct, fmtPrice, fmtVol } from "@/lib/format";
import { useMarket } from "./MarketProvider";
import PriceChart from "./PriceChart";
import { MacdPane, RsiPane } from "./IndicatorPanes";
import SignalPanel from "./SignalPanel";
import MtfPanel from "./MtfPanel";
import { MODE_LABEL, RandomMode } from "./RandomButtons";

const INTERVALS = ["15m", "1h", "4h", "1d"];

export default function CoinView({ symbol }: { symbol: string }) {
  const [interval, setInterval] = useState("15m"); // default M15 — entry timeframe scalping
  const { candles, error } = useKlines(symbol, interval);
  const { tickers } = useMarket();
  const info = coinInfo(symbol);
  const ticker = tickers[symbol];
  const category = ticker?.category ?? info.category;
  const { mtf, loading: mtfLoading, error: mtfError } = useMtf(symbol, category);

  // Banner jika coin ini dipilih oleh tombol Random Coin
  const [picked, setPicked] = useState<{ mode: string; sig: string; conf: string } | null>(null);
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const mode = sp.get("pick");
    if (mode) setPicked({ mode, sig: sp.get("sig") ?? "-", conf: sp.get("conf") ?? "-" });
  }, [symbol]);

  const lastClosedTime = candles?.[candles.length - 1]?.time ?? 0;
  // Analisa chart (S/R + ringkasan indikator) mengikuti timeframe yang sedang dilihat;
  // dihitung ulang saat candle baru terbentuk, bukan setiap tick
  const analysis = useMemo(
    () => (candles ? buildAnalysis(candles, category) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [symbol, interval, lastClosedTime, candles === null]
  );

  const livePrice = ticker?.price ?? candles?.[candles.length - 1]?.close;
  const liveChange = ticker?.changePct;

  return (
    <div className="space-y-5">
      {/* Header coin */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-white">
              {info.base}
              <span className="text-slate-500">/USDT</span>
            </h1>
            <span
              className={`rounded px-2 py-0.5 text-xs font-medium ${
                category === "meme"
                  ? "bg-fuchsia-500/15 text-fuchsia-400"
                  : category === "major"
                    ? "bg-sky-500/15 text-sky-400"
                    : "bg-slate-500/15 text-slate-400"
              }`}
            >
              {CATEGORY_LABEL[category]}
            </span>
          </div>
          <p className="text-sm text-slate-400">{info.name}</p>
        </div>
        <div className="text-right">
          <p className="font-mono text-3xl font-bold text-white">
            {livePrice !== undefined ? fmtPrice(livePrice) : "…"}
          </p>
          {liveChange !== undefined && (
            <p className={`font-mono text-sm ${liveChange >= 0 ? "text-up" : "text-down"}`}>
              {fmtPct(liveChange)} (24j)
              {ticker && <span className="ml-2 text-slate-500">Vol {fmtVol(ticker.quoteVolume)}</span>}
            </p>
          )}
        </div>
      </div>

      {picked && (
        <div className="rounded-xl border border-accent/40 bg-accent/10 p-3 text-sm text-amber-200">
          🎲 Coin ini dipilih otomatis oleh{" "}
          <b>{MODE_LABEL[picked.mode as RandomMode] ?? "Random Coin"}</b> — sinyal saat scan:{" "}
          <b>{picked.sig}</b>, confidence <b>{picked.conf}%</b>. Verifikasi analisa multi-timeframe di bawah
          sebelum mengambil posisi.
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-down/40 bg-down/10 p-4 text-sm text-down">
          {error} — pastikan simbol <b>{symbol}</b> tersedia di Binance Spot.
        </div>
      )}

      {!error && !candles && (
        <div className="flex h-64 items-center justify-center rounded-xl border border-line bg-panel text-slate-500">
          Memuat data candle {symbol}…
        </div>
      )}

      {candles && (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_440px]">
          {/* Kolom chart */}
          <div className="min-w-0 space-y-4">
            <div className="rounded-xl border border-line bg-panel p-3">
              <div className="mb-2 flex items-center justify-between">
                <div className="flex gap-1">
                  {INTERVALS.map((iv) => (
                    <button
                      key={iv}
                      onClick={() => setInterval(iv)}
                      className={`rounded-md px-3 py-1 text-xs font-medium ${
                        interval === iv
                          ? "bg-accent text-black"
                          : "bg-card text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      {iv}
                    </button>
                  ))}
                </div>
                <p className="hidden text-[11px] text-slate-500 sm:block">
                  <span className="text-accent">─ EMA21</span>{" "}
                  <span className="text-violet-400">─ EMA50</span>{" "}
                  <span className="text-teal-400">⋯ Support</span>{" "}
                  <span className="text-violet-300">⋯ Resistance</span>{" "}
                  <span className="text-sky-400">┄ Trendline</span>
                </p>
              </div>
              <PriceChart candles={candles} analysis={analysis} plan={mtf ?? analysis} />
              {mtf && (
                <p className="mt-1 text-[11px] text-slate-500">
                  Garis Entry/TP/SL berasal dari trade plan M15 (scalping) — tetap sama walau timeframe chart
                  diganti. Support/resistance mengikuti timeframe chart ({interval}).
                </p>
              )}
            </div>

            <div className="rounded-xl border border-line bg-panel p-3">
              <p className="mb-1 text-xs font-medium text-slate-400">RSI (14)</p>
              <RsiPane candles={candles} />
            </div>
            <div className="rounded-xl border border-line bg-panel p-3">
              <p className="mb-1 text-xs font-medium text-slate-400">MACD (12, 26, 9)</p>
              <MacdPane candles={candles} />
            </div>

            {/* Ringkasan indikator timeframe chart */}
            {analysis && (
              <div className="rounded-xl border border-line bg-panel p-4">
                <h3 className="mb-3 font-semibold text-white">Ringkasan Indikator ({interval})</h3>
                <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm sm:grid-cols-3">
                  <Ind label="Trend" value={analysis.snapshot.trend} />
                  <Ind
                    label="RSI (14)"
                    value={analysis.snapshot.rsi.toFixed(1)}
                    cls={
                      analysis.snapshot.rsi > 70
                        ? "text-down"
                        : analysis.snapshot.rsi < 30
                          ? "text-up"
                          : "text-white"
                    }
                  />
                  <Ind
                    label="MACD Hist"
                    value={analysis.snapshot.macdHist >= 0 ? "Positif" : "Negatif"}
                    cls={analysis.snapshot.macdHist >= 0 ? "text-up" : "text-down"}
                  />
                  <Ind label="EMA 21" value={fmtPrice(analysis.snapshot.ema21)} />
                  <Ind label="EMA 50" value={fmtPrice(analysis.snapshot.ema50)} />
                  <Ind
                    label="Volatilitas (ATR)"
                    value={`${analysis.snapshot.atrPct.toFixed(2)}%`}
                    cls={analysis.snapshot.atrPct > 5 ? "text-amber-400" : "text-white"}
                  />
                  <Ind label="Volume" value={analysis.snapshot.volumeTrend} />
                  <Ind
                    label="Pola Candle"
                    value={
                      analysis.snapshot.patterns.length > 0
                        ? analysis.snapshot.patterns.map((p) => p.name).join(", ")
                        : "Tidak ada pola khusus"
                    }
                  />
                </div>
                <div className="mt-3 grid gap-2 text-xs text-slate-400 sm:grid-cols-2">
                  <p>
                    <span className="text-teal-400">Support:</span>{" "}
                    {analysis.supports.length > 0
                      ? analysis.supports.map(fmtPrice).join(" • ")
                      : "belum terdeteksi"}
                  </p>
                  <p>
                    <span className="text-violet-300">Resistance:</span>{" "}
                    {analysis.resistances.length > 0
                      ? analysis.resistances.map(fmtPrice).join(" • ")
                      : "belum terdeteksi"}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Kolom sinyal: MTF + rekomendasi */}
          <div className="min-w-0 space-y-4">
            {mtfLoading && (
              <div className="flex h-40 items-center justify-center rounded-xl border border-line bg-panel text-sm text-slate-500">
                <span className="animate-pulse">⏳ Menganalisa 4 timeframe (M15 • H1 • H4 • D1)…</span>
              </div>
            )}
            {mtfError && !mtfLoading && (
              <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-300">
                {mtfError} Rekomendasi di bawah memakai analisa timeframe chart saja.
              </div>
            )}
            {mtf && <MtfPanel mtf={mtf} />}
            {(mtf ?? analysis) ? (
              <SignalPanel analysis={(mtf ?? analysis)!} category={category} />
            ) : (
              !mtfLoading && (
                <div className="rounded-xl border border-line bg-panel p-4 text-sm text-slate-500">
                  Data candle belum cukup untuk analisa (butuh minimal 60 candle).
                </div>
              )
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function Ind({ label, value, cls = "text-white" }: { label: string; value: string; cls?: string }) {
  return (
    <div>
      <p className="text-[11px] uppercase tracking-wide text-slate-500">{label}</p>
      <p className={`font-medium ${cls}`}>{value}</p>
    </div>
  );
}
