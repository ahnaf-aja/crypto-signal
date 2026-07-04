export interface Candle {
  time: number; // unix detik
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export function emaSeries(values: number[], period: number): number[] {
  const k = 2 / (period + 1);
  const out: number[] = [];
  let prev = values[0] ?? 0;
  for (let i = 0; i < values.length; i++) {
    prev = i === 0 ? values[0] : values[i] * k + prev * (1 - k);
    out.push(prev);
  }
  return out;
}

export function smaSeries(values: number[], period: number): number[] {
  const out: number[] = new Array(values.length).fill(NaN);
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    sum += values[i];
    if (i >= period) sum -= values[i - period];
    if (i >= period - 1) out[i] = sum / period;
  }
  return out;
}

// RSI dengan smoothing Wilder
export function rsiSeries(closes: number[], period = 14): number[] {
  const out: number[] = new Array(closes.length).fill(NaN);
  let gain = 0;
  let loss = 0;
  for (let i = 1; i < closes.length; i++) {
    const d = closes[i] - closes[i - 1];
    const g = Math.max(d, 0);
    const l = Math.max(-d, 0);
    if (i <= period) {
      gain += g;
      loss += l;
      if (i === period) {
        gain /= period;
        loss /= period;
        const rs = loss === 0 ? 100 : gain / loss;
        out[i] = 100 - 100 / (1 + rs);
      }
    } else {
      gain = (gain * (period - 1) + g) / period;
      loss = (loss * (period - 1) + l) / period;
      const rs = loss === 0 ? 100 : gain / loss;
      out[i] = 100 - 100 / (1 + rs);
    }
  }
  return out;
}

export interface MacdResult {
  macd: number[];
  signal: number[];
  hist: number[];
}

export function macdSeries(closes: number[], fast = 12, slow = 26, sig = 9): MacdResult {
  const emaFast = emaSeries(closes, fast);
  const emaSlow = emaSeries(closes, slow);
  const macd = closes.map((_, i) => emaFast[i] - emaSlow[i]);
  const signal = emaSeries(macd, sig);
  const hist = macd.map((m, i) => m - signal[i]);
  return { macd, signal, hist };
}

// ATR dengan smoothing Wilder
export function atrSeries(candles: Candle[], period = 14): number[] {
  const out: number[] = new Array(candles.length).fill(NaN);
  let atr = 0;
  for (let i = 1; i < candles.length; i++) {
    const c = candles[i];
    const prevClose = candles[i - 1].close;
    const tr = Math.max(
      c.high - c.low,
      Math.abs(c.high - prevClose),
      Math.abs(c.low - prevClose)
    );
    if (i <= period) {
      atr += tr;
      if (i === period) {
        atr /= period;
        out[i] = atr;
      }
    } else {
      atr = (atr * (period - 1) + tr) / period;
      out[i] = atr;
    }
  }
  return out;
}

export interface Pivot {
  index: number;
  time: number;
  price: number;
  kind: "high" | "low";
}

// Deteksi swing high/low (fraktal) dengan k candle kiri-kanan
export function findPivots(candles: Candle[], k = 3): Pivot[] {
  const pivots: Pivot[] = [];
  for (let i = k; i < candles.length - k; i++) {
    let isHigh = true;
    let isLow = true;
    for (let j = i - k; j <= i + k; j++) {
      if (j === i) continue;
      if (candles[j].high >= candles[i].high) isHigh = false;
      if (candles[j].low <= candles[i].low) isLow = false;
      if (!isHigh && !isLow) break;
    }
    if (isHigh)
      pivots.push({ index: i, time: candles[i].time, price: candles[i].high, kind: "high" });
    if (isLow)
      pivots.push({ index: i, time: candles[i].time, price: candles[i].low, kind: "low" });
  }
  return pivots;
}

// Gabungkan level pivot yang berdekatan (< tol%) menjadi satu level S/R
export function clusterLevels(prices: number[], tolPct = 0.4): number[] {
  if (prices.length === 0) return [];
  const sorted = [...prices].sort((a, b) => a - b);
  const clusters: number[][] = [[sorted[0]]];
  for (let i = 1; i < sorted.length; i++) {
    const last = clusters[clusters.length - 1];
    const ref = last[last.length - 1];
    if (ref > 0 && ((sorted[i] - ref) / ref) * 100 <= tolPct) last.push(sorted[i]);
    else clusters.push([sorted[i]]);
  }
  return clusters.map((c) => c.reduce((a, b) => a + b, 0) / c.length);
}

export interface PatternHit {
  name: string;
  bias: "bullish" | "bearish" | "netral";
  note: string;
}

// Deteksi pola candlestick sederhana pada candle terakhir yang sudah close
export function detectPatterns(candles: Candle[]): PatternHit[] {
  const hits: PatternHit[] = [];
  if (candles.length < 4) return hits;
  const c1 = candles[candles.length - 2]; // candle close terakhir
  const c0 = candles[candles.length - 3]; // candle sebelumnya
  const body = Math.abs(c1.close - c1.open);
  const range = c1.high - c1.low;
  if (range <= 0) return hits;
  const upper = c1.high - Math.max(c1.open, c1.close);
  const lower = Math.min(c1.open, c1.close) - c1.low;
  const prevBody = Math.abs(c0.close - c0.open);

  const bullishEngulf =
    c0.close < c0.open &&
    c1.close > c1.open &&
    c1.close >= Math.max(c0.open, c0.close) &&
    c1.open <= Math.min(c0.open, c0.close) &&
    body > prevBody;
  const bearishEngulf =
    c0.close > c0.open &&
    c1.close < c1.open &&
    c1.open >= Math.max(c0.open, c0.close) &&
    c1.close <= Math.min(c0.open, c0.close) &&
    body > prevBody;

  if (bullishEngulf)
    hits.push({
      name: "Bullish Engulfing",
      bias: "bullish",
      note: "Candle hijau menelan penuh candle merah sebelumnya, tanda buyer mengambil alih.",
    });
  if (bearishEngulf)
    hits.push({
      name: "Bearish Engulfing",
      bias: "bearish",
      note: "Candle merah menelan penuh candle hijau sebelumnya, tanda seller mengambil alih.",
    });
  if (body < 0.1 * range)
    hits.push({
      name: "Doji",
      bias: "netral",
      note: "Body sangat kecil — pasar sedang ragu-ragu, tunggu konfirmasi arah.",
    });
  else if (lower > 2 * body && upper < body)
    hits.push({
      name: "Hammer / Long Lower Wick",
      bias: "bullish",
      note: "Sumbu bawah panjang menunjukkan harga sempat ditekan tapi buyer menolak harga rendah.",
    });
  else if (upper > 2 * body && lower < body)
    hits.push({
      name: "Shooting Star / Long Upper Wick",
      bias: "bearish",
      note: "Sumbu atas panjang menunjukkan seller menolak harga tinggi.",
    });
  return hits;
}
