"use client";

import { useEffect, useRef } from "react";
import {
  ColorType,
  IChartApi,
  LineStyle,
  UTCTimestamp,
  createChart,
} from "lightweight-charts";
import { Candle, macdSeries, rsiSeries } from "@/lib/indicators";

const BASE_OPTS = {
  layout: {
    background: { type: ColorType.Solid, color: "transparent" },
    textColor: "#64748b",
    fontSize: 10,
  },
  grid: { vertLines: { color: "#1a212b" }, horzLines: { color: "#1a212b" } },
  rightPriceScale: { borderColor: "#242B35" },
  timeScale: { borderColor: "#242B35", timeVisible: true, secondsVisible: false },
};

export function RsiPane({ candles }: { candles: Candle[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const chart = createChart(el, { ...BASE_OPTS, width: el.clientWidth, height: 130 });
    chartRef.current = chart;
    const line = chart.addLineSeries({
      color: "#F0B90B",
      lineWidth: 1,
      priceLineVisible: false,
    });
    line.createPriceLine({ price: 70, color: "#EA394366", lineWidth: 1, lineStyle: LineStyle.Dashed, axisLabelVisible: false, title: "" });
    line.createPriceLine({ price: 30, color: "#16C78466", lineWidth: 1, lineStyle: LineStyle.Dashed, axisLabelVisible: false, title: "" });

    const rsi = rsiSeries(candles.map((c) => c.close), 14);
    line.setData(
      candles
        .map((c, i) => ({ time: c.time as UTCTimestamp, value: rsi[i] }))
        .filter((d) => isFinite(d.value))
    );
    chart.timeScale().fitContent();

    const ro = new ResizeObserver(() => chart.applyOptions({ width: el.clientWidth }));
    ro.observe(el);
    return () => {
      ro.disconnect();
      chart.remove();
    };
  }, [candles]);

  return <div ref={ref} className="w-full" />;
}

export function MacdPane({ candles }: { candles: Candle[] }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const chart = createChart(el, { ...BASE_OPTS, width: el.clientWidth, height: 130 });
    const histSeries = chart.addHistogramSeries({ priceLineVisible: false });
    const macdLine = chart.addLineSeries({ color: "#38bdf8", lineWidth: 1, priceLineVisible: false });
    const sigLine = chart.addLineSeries({ color: "#f472b6", lineWidth: 1, priceLineVisible: false });

    const { macd, signal, hist } = macdSeries(candles.map((c) => c.close));
    histSeries.setData(
      candles.map((c, i) => ({
        time: c.time as UTCTimestamp,
        value: hist[i],
        color: hist[i] >= 0 ? "#16C78488" : "#EA394388",
      }))
    );
    macdLine.setData(candles.map((c, i) => ({ time: c.time as UTCTimestamp, value: macd[i] })));
    sigLine.setData(candles.map((c, i) => ({ time: c.time as UTCTimestamp, value: signal[i] })));
    chart.timeScale().fitContent();

    const ro = new ResizeObserver(() => chart.applyOptions({ width: el.clientWidth }));
    ro.observe(el);
    return () => {
      ro.disconnect();
      chart.remove();
    };
  }, [candles]);

  return <div ref={ref} className="w-full" />;
}
