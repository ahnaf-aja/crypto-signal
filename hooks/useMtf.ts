"use client";

import { useEffect, useState } from "react";
import { Category } from "@/lib/coins";
import { Candle } from "@/lib/indicators";
import { MtfResult, TF_ORDER, analyzeTimeframe, combineMtf } from "@/lib/mtf";

// Analisa multi-timeframe (D1/H4/H1/M15) untuk satu coin.
// Fetch 4 set candle via REST, hitung di client, refresh tiap 2 menit.
export function useMtf(symbol: string, category: Category) {
  const [mtf, setMtf] = useState<MtfResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;

    const toCandles = (rows: any): Candle[] | null =>
      Array.isArray(rows) && rows.length >= 60
        ? rows.map((k: any[]) => ({
            time: k[0] / 1000,
            open: +k[1],
            high: +k[2],
            low: +k[3],
            close: +k[4],
            volume: +k[5],
          }))
        : null;

    const load = async () => {
      try {
        const res = await Promise.all(
          TF_ORDER.map((tf) =>
            fetch(`/api/klines?symbol=${symbol}&interval=${tf.interval}&limit=${tf.limit}`).then((r) => r.json())
          )
        );
        if (!alive) return;
        const [d1C, h4C, h1C, m15C] = res.map(toCandles);
        if (!d1C || !h4C || !h1C || !m15C) {
          setError("Data candle multi-timeframe belum lengkap untuk coin ini.");
          setLoading(false);
          return;
        }
        const d1 = analyzeTimeframe(d1C, category, "D1");
        const h4 = analyzeTimeframe(h4C, category, "H4");
        const h1 = analyzeTimeframe(h1C, category, "H1");
        const m15 = analyzeTimeframe(m15C, category, "M15", true);
        if (!d1 || !h4 || !h1 || !m15) {
          setError("Candle belum cukup untuk analisa multi-timeframe.");
          setLoading(false);
          return;
        }
        setMtf(combineMtf({ m15, h1, h4, d1, m15Candles: m15C, category }));
        setError(null);
        setLoading(false);
      } catch {
        if (alive) {
          setError("Gagal memuat analisa multi-timeframe.");
          setLoading(false);
        }
      }
    };

    setLoading(true);
    setMtf(null);
    setError(null);
    load();
    const timer = setInterval(load, 120_000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [symbol, category]);

  return { mtf, loading, error };
}
