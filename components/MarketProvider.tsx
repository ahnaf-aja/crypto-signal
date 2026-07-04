"use client";

import { ReactNode, createContext, useContext, useEffect, useRef, useState } from "react";
import { Category } from "@/lib/coins";

export interface Ticker {
  symbol: string;
  base: string;
  name: string;
  category: Category;
  price: number;
  open: number;
  high: number;
  low: number;
  quoteVolume: number;
  changePct: number;
}

interface MarketState {
  tickers: Record<string, Ticker>;
  connected: boolean;
}

const Ctx = createContext<MarketState>({ tickers: {}, connected: false });
export const useMarket = () => useContext(Ctx);

const WS_URLS = [
  "wss://data-stream.binance.vision/ws/!miniTicker@arr",
  "wss://stream.binance.com:9443/ws/!miniTicker@arr",
];

export function MarketProvider({ children }: { children: ReactNode }) {
  const [tickers, setTickers] = useState<Record<string, Ticker>>({});
  const [connected, setConnected] = useState(false);
  // Universe simbol yang dikenal (diisi dari REST) — update WS di luar universe diabaikan
  const universeRef = useRef<Set<string>>(new Set());
  // Buffer pesan WS: di-flush ke state tiap 2 detik agar 600 coin tidak memicu render tiap detik
  const bufferRef = useRef<Map<string, any>>(new Map());

  useEffect(() => {
    let alive = true;
    let ws: WebSocket | undefined;
    let retryTimer: ReturnType<typeof setTimeout>;
    let urlIdx = 0;

    const loadSnapshot = () => {
      fetch("/api/tickers")
        .then((r) => r.json())
        .then((rows: any) => {
          if (!alive || !Array.isArray(rows)) return;
          setTickers((prev) => {
            const next = { ...prev };
            for (const r of rows) {
              universeRef.current.add(r.symbol);
              next[r.symbol] = r as Ticker;
            }
            return next;
          });
        })
        .catch(() => {});
    };
    loadSnapshot();
    const pollTimer = setInterval(loadSnapshot, 30_000); // refresh universe + cadangan jika WS mati

    const flushTimer = setInterval(() => {
      const buf = bufferRef.current;
      if (buf.size === 0) return;
      const entries = Array.from(buf.values());
      buf.clear();
      setTickers((prev) => {
        const next = { ...prev };
        for (const t of entries) {
          const cur = next[t.s];
          if (!cur) continue; // hanya simbol yang sudah dikenal dari REST
          const open = +t.o;
          const close = +t.c;
          next[t.s] = {
            ...cur,
            price: close,
            open,
            high: +t.h,
            low: +t.l,
            quoteVolume: +t.q,
            changePct: open ? ((close - open) / open) * 100 : cur.changePct,
          };
        }
        return next;
      });
    }, 2_000);

    const connect = () => {
      if (!alive) return;
      try {
        ws = new WebSocket(WS_URLS[urlIdx % WS_URLS.length]);
      } catch {
        return;
      }
      ws.onopen = () => setConnected(true);
      ws.onmessage = (ev) => {
        try {
          const arr = JSON.parse(ev.data);
          if (!Array.isArray(arr)) return;
          for (const t of arr) {
            if (universeRef.current.has(t.s)) bufferRef.current.set(t.s, t);
          }
        } catch {}
      };
      ws.onclose = () => {
        setConnected(false);
        if (alive) {
          urlIdx++;
          retryTimer = setTimeout(connect, 3000);
        }
      };
      ws.onerror = () => ws?.close();
    };
    connect();

    return () => {
      alive = false;
      clearTimeout(retryTimer);
      clearInterval(pollTimer);
      clearInterval(flushTimer);
      ws?.close();
    };
  }, []);

  return <Ctx.Provider value={{ tickers, connected }}>{children}</Ctx.Provider>;
}
