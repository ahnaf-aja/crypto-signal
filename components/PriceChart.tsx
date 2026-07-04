"use client";

import { useEffect, useMemo, useRef } from "react";
import {
  ColorType,
  IChartApi,
  IPriceLine,
  ISeriesApi,
  LineStyle,
  UTCTimestamp,
  createChart,
} from "lightweight-charts";
import { Candle, emaSeries } from "@/lib/indicators";
import { Analysis, Direction } from "@/lib/analysis";
import { pricePrecision } from "@/lib/format";

// Level trade (entry/TP/SL) yang digambar di chart — bisa dari analisa MTF (M15)
// walaupun chart sedang menampilkan timeframe lain
export interface TradePlan {
  direction: Direction;
  entry: number;
  sl: number;
  tps: number[];
}

const CHART_OPTS = {
  layout: {
    background: { type: ColorType.Solid, color: "transparent" },
    textColor: "#94a3b8",
  },
  grid: {
    vertLines: { color: "#1a212b" },
    horzLines: { color: "#1a212b" },
  },
  rightPriceScale: { borderColor: "#242B35" },
  timeScale: { borderColor: "#242B35", timeVisible: true, secondsVisible: false },
  crosshair: { mode: 0 as const },
};

export default function PriceChart({
  candles,
  analysis,
  plan,
}: {
  candles: Candle[];
  analysis: Analysis | null;
  plan?: TradePlan | null;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const candleSeriesRef = useRef<ISeriesApi<"Candlestick"> | null>(null);
  const ema21Ref = useRef<ISeriesApi<"Line"> | null>(null);
  const ema50Ref = useRef<ISeriesApi<"Line"> | null>(null);
  const trendlineRef = useRef<ISeriesApi<"Line"> | null>(null);
  const priceLinesRef = useRef<IPriceLine[]>([]);
  const lastKeyRef = useRef<string>("");

  const precision = pricePrecision(candles[candles.length - 1]?.close ?? 1);

  // Buat chart sekali
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const chart = createChart(el, {
      ...CHART_OPTS,
      width: el.clientWidth,
      height: 420,
    });
    chartRef.current = chart;
    candleSeriesRef.current = chart.addCandlestickSeries({
      upColor: "#16C784",
      downColor: "#EA3943",
      borderUpColor: "#16C784",
      borderDownColor: "#EA3943",
      wickUpColor: "#16C784",
      wickDownColor: "#EA3943",
    });
    ema21Ref.current = chart.addLineSeries({
      color: "#F0B90B",
      lineWidth: 1,
      priceLineVisible: false,
      lastValueVisible: false,
      title: "EMA 21",
    });
    ema50Ref.current = chart.addLineSeries({
      color: "#8b5cf6",
      lineWidth: 1,
      priceLineVisible: false,
      lastValueVisible: false,
      title: "EMA 50",
    });
    trendlineRef.current = chart.addLineSeries({
      color: "#38bdf8",
      lineWidth: 1,
      lineStyle: LineStyle.Dashed,
      priceLineVisible: false,
      lastValueVisible: false,
    });

    const ro = new ResizeObserver(() => chart.applyOptions({ width: el.clientWidth }));
    ro.observe(el);
    return () => {
      ro.disconnect();
      chart.remove();
      chartRef.current = null;
      lastKeyRef.current = "";
    };
  }, []);

  // Isi / update data
  useEffect(() => {
    const series = candleSeriesRef.current;
    if (!series || candles.length === 0) return;
    series.applyOptions({
      priceFormat: { type: "price", precision, minMove: Math.pow(10, -precision) },
    });

    const ema21 = emaSeries(candles.map((c) => c.close), 21);
    const ema50 = emaSeries(candles.map((c) => c.close), 50);
    const key = `${candles[0].time}-${candles.length}`;
    const last = candles[candles.length - 1];
    const toBar = (c: Candle) => ({
      time: c.time as UTCTimestamp,
      open: c.open,
      high: c.high,
      low: c.low,
      close: c.close,
    });

    if (key === lastKeyRef.current) {
      // Hanya candle terakhir yang berubah (tick realtime) — update ringan tanpa reset zoom
      series.update(toBar(last));
      ema21Ref.current?.update({
        time: last.time as UTCTimestamp,
        value: ema21[ema21.length - 1],
      });
      ema50Ref.current?.update({
        time: last.time as UTCTimestamp,
        value: ema50[ema50.length - 1],
      });
    } else {
      series.setData(candles.map(toBar));
      ema21Ref.current?.setData(
        candles.map((c, i) => ({ time: c.time as UTCTimestamp, value: ema21[i] }))
      );
      ema50Ref.current?.setData(
        candles.map((c, i) => ({ time: c.time as UTCTimestamp, value: ema50[i] }))
      );
      chartRef.current?.timeScale().fitContent();
      lastKeyRef.current = key;
    }
  }, [candles, precision]);

  // Garis entry / TP / SL (dari trade plan) + support / resistance / trendline (dari analisa chart)
  const activePlan: TradePlan | null = plan ?? analysis;
  const levelKey = useMemo(
    () =>
      [
        activePlan ? [activePlan.direction, activePlan.entry, activePlan.sl, ...activePlan.tps].join(",") : "",
        analysis ? [...analysis.supports, ...analysis.resistances].join(",") : "",
      ].join("|"),
    [activePlan, analysis]
  );
  useEffect(() => {
    const series = candleSeriesRef.current;
    if (!series) return;
    for (const pl of priceLinesRef.current) series.removePriceLine(pl);
    priceLinesRef.current = [];
    if (!activePlan && !analysis) return;

    const add = (price: number, color: string, title: string, style = LineStyle.Dashed) => {
      priceLinesRef.current.push(
        series.createPriceLine({
          price,
          color,
          lineWidth: 1,
          lineStyle: style,
          axisLabelVisible: true,
          title,
        })
      );
    };

    if (activePlan && activePlan.direction !== "NEUTRAL") {
      add(activePlan.entry, "#F0B90B", "Entry", LineStyle.Solid);
      add(activePlan.sl, "#EA3943", "SL", LineStyle.Solid);
      activePlan.tps.forEach((tp, i) => add(tp, "#16C784", `TP${i + 1}`));
    }
    analysis?.supports.forEach((s) => add(s, "#14b8a6", "Support", LineStyle.SparseDotted));
    analysis?.resistances.forEach((r) => add(r, "#a78bfa", "Resist", LineStyle.SparseDotted));

    trendlineRef.current?.setData(
      analysis?.trendline
        ? analysis.trendline.map((p) => ({ time: p.time as UTCTimestamp, value: p.value }))
        : []
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [levelKey]);

  return <div ref={containerRef} className="w-full" />;
}
