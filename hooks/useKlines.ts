"use client";

import { useEffect, useState } from "react";
import { Candle } from "@/lib/indicators";

const WS_BASES = ["wss://data-stream.binance.vision/ws", "wss://stream.binance.com:9443/ws"];

export function useKlines(symbol: string, interval: string) {
  const [candles, setCandles] = useState<Candle[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    let ws: WebSocket | undefined;
    setCandles(null);
    setError(null);

    fetch(`/api/klines?symbol=${symbol}&interval=${interval}&limit=300`)
      .then((r) => r.json())
      .then((rows: any) => {
        if (!alive) return;
        if (!Array.isArray(rows)) {
          setError(rows?.error ?? "Data tidak tersedia untuk simbol ini");
          return;
        }
        setCandles(
          rows.map((k: any[]) => ({
            time: k[0] / 1000,
            open: +k[1],
            high: +k[2],
            low: +k[3],
            close: +k[4],
            volume: +k[5],
          }))
        );
        // Update candle terakhir secara realtime lewat WebSocket
        try {
          ws = new WebSocket(`${WS_BASES[0]}/${symbol.toLowerCase()}@kline_${interval}`);
          ws.onmessage = (ev) => {
            try {
              const k = JSON.parse(ev.data)?.k;
              if (!k) return;
              const c: Candle = {
                time: k.t / 1000,
                open: +k.o,
                high: +k.h,
                low: +k.l,
                close: +k.c,
                volume: +k.v,
              };
              setCandles((prev) => {
                if (!prev || prev.length === 0) return prev;
                const last = prev[prev.length - 1];
                if (c.time === last.time) return [...prev.slice(0, -1), c];
                if (c.time > last.time) return [...prev.slice(1), c];
                return prev;
              });
            } catch {}
          };
        } catch {}
      })
      .catch(() => {
        if (alive) setError("Gagal mengambil data. Periksa koneksi internet.");
      });

    return () => {
      alive = false;
      ws?.close();
    };
  }, [symbol, interval]);

  return { candles, error };
}
