import {
  Candle,
  atrSeries,
  clusterLevels,
  detectPatterns,
  emaSeries,
  findPivots,
  macdSeries,
  rsiSeries,
  smaSeries,
} from "./indicators";
import { Category } from "./coins";
import { fmtPrice } from "./format";

export type Direction = "LONG" | "SHORT" | "NEUTRAL";

export interface TrendlinePoint {
  time: number;
  value: number;
}

export interface Analysis {
  direction: Direction;
  score: number;
  confidence: number; // 0-100
  entry: number;
  sl: number;
  tps: number[]; // TP1, TP2, TP3
  rr: number; // risk:reward berdasarkan TP2
  reasons: string[]; // alasan long/short
  caveats: string[]; // catatan sinyal berlawanan
  tpReasons: string[];
  slReasons: string[];
  warnings: string[]; // peringatan risiko (terutama meme coin)
  supports: number[]; // urut terdekat dari harga
  resistances: number[];
  trendline: TrendlinePoint[] | null;
  snapshot: {
    price: number;
    rsi: number;
    ema9: number;
    ema21: number;
    ema50: number;
    macd: number;
    macdSignal: number;
    macdHist: number;
    atr: number;
    atrPct: number; // ATR sebagai % harga
    trend: string;
    volumeTrend: "meningkat" | "menurun" | "stabil";
    patterns: { name: string; bias: string; note: string }[];
  };
}

function nearRoundLevel(price: number): number | null {
  if (price <= 0) return null;
  const mag = Math.pow(10, Math.floor(Math.log10(price)));
  const step = mag / 2;
  const nearest = Math.round(price / step) * step;
  if (Math.abs(price - nearest) / price < 0.004) return nearest;
  return null;
}

export function buildAnalysis(candles: Candle[], category: Category): Analysis | null {
  if (!candles || candles.length < 60) return null;
  const n = candles.length;
  const closes = candles.map((c) => c.close);
  const vols = candles.map((c) => c.volume);
  const price = closes[n - 1];
  const isMeme = category === "meme";

  const ema9 = emaSeries(closes, 9);
  const ema21 = emaSeries(closes, 21);
  const ema50 = emaSeries(closes, 50);
  const rsi = rsiSeries(closes, 14);
  const { macd, signal, hist } = macdSeries(closes);
  const atr = atrSeries(candles, 14);

  const i = n - 1;
  const lastRsi = rsi[i] ?? 50;
  const lastAtr = atr[i] ?? price * 0.02;
  const atrPct = (lastAtr / price) * 100;

  // Volume trend: rata-rata 5 candle terakhir vs rata-rata 20
  const volSma20 = smaSeries(vols, 20);
  const volSma5 = smaSeries(vols, 5);
  const volRatio =
    isFinite(volSma5[i]) && isFinite(volSma20[i]) && volSma20[i] > 0
      ? volSma5[i] / volSma20[i]
      : 1;
  const volumeTrend: "meningkat" | "menurun" | "stabil" =
    volRatio > 1.2 ? "meningkat" : volRatio < 0.8 ? "menurun" : "stabil";

  // Support & resistance dari swing pivot
  const pivots = findPivots(candles.slice(0, n - 1), 3);
  const highLevels = clusterLevels(pivots.filter((p) => p.kind === "high").map((p) => p.price));
  const lowLevels = clusterLevels(pivots.filter((p) => p.kind === "low").map((p) => p.price));
  const resistances = highLevels.filter((l) => l > price * 1.001).sort((a, b) => a - b);
  const supports = lowLevels.filter((l) => l < price * 0.999).sort((a, b) => b - a);

  // Breakout / breakdown: close menembus high/low 20 candle sebelumnya
  const lookback = candles.slice(Math.max(0, n - 22), n - 1);
  const recentHigh = Math.max(...lookback.map((c) => c.high));
  const recentLow = Math.min(...lookback.map((c) => c.low));
  const lastVol = vols[n - 2] ?? vols[i]; // volume candle close terakhir
  const volConfirm = isFinite(volSma20[i]) && volSma20[i] > 0 && lastVol > 1.4 * volSma20[i];
  const breakout = price > recentHigh;
  const breakdown = price < recentLow;

  const patterns = detectPatterns(candles);

  // ===== Skoring bullish vs bearish =====
  let score = 0;
  const bullish: string[] = [];
  const bearish: string[] = [];

  // Trend EMA
  if (ema9[i] > ema21[i] && ema21[i] > ema50[i]) {
    score += 1.5;
    bullish.push("Susunan EMA 9 > EMA 21 > EMA 50 menunjukkan trend naik yang tersusun rapi.");
  } else if (ema9[i] < ema21[i] && ema21[i] < ema50[i]) {
    score -= 1.5;
    bearish.push("Susunan EMA 9 < EMA 21 < EMA 50 menunjukkan trend turun yang tersusun rapi.");
  }
  if (price > ema50[i]) {
    score += 1;
    bullish.push("Harga bergerak di atas EMA 50 — bias jangka menengah masih bullish.");
  } else {
    score -= 1;
    bearish.push("Harga bergerak di bawah EMA 50 — bias jangka menengah masih bearish.");
  }

  // MACD
  if (macd[i] > signal[i]) {
    score += 1;
    bullish.push("Garis MACD berada di atas garis sinyal (momentum bullish).");
  } else {
    score -= 1;
    bearish.push("Garis MACD berada di bawah garis sinyal (momentum bearish).");
  }
  if (hist[i] > hist[i - 1] && hist[i - 1] > hist[i - 2]) {
    score += 0.5;
    bullish.push("Histogram MACD naik beberapa candle terakhir — tekanan beli menguat.");
  } else if (hist[i] < hist[i - 1] && hist[i - 1] < hist[i - 2]) {
    score -= 0.5;
    bearish.push("Histogram MACD turun beberapa candle terakhir — tekanan jual menguat.");
  }

  // RSI
  if (lastRsi >= 55 && lastRsi <= 70) {
    score += 0.5;
    bullish.push(`RSI ${lastRsi.toFixed(1)} masih sehat: momentum naik tapi belum overbought.`);
  } else if (lastRsi >= 30 && lastRsi <= 45) {
    score -= 0.5;
    bearish.push(`RSI ${lastRsi.toFixed(1)} melemah: momentum turun tapi belum oversold.`);
  }

  // Breakout / breakdown
  if (breakout) {
    score += 1.5;
    bullish.push(
      `Harga breakout di atas high 20 candle terakhir (${fmtPrice(recentHigh)}).` +
        (volConfirm ? " Volume ikut naik saat breakout — konfirmasi kuat." : "")
    );
    if (volConfirm) score += 0.5;
    else bullish.push("Catatan: volume breakout belum terlalu besar, waspadai false breakout.");
  } else if (breakdown) {
    score -= 1.5;
    bearish.push(
      `Harga breakdown di bawah low 20 candle terakhir (${fmtPrice(recentLow)}).` +
        (volConfirm ? " Volume ikut naik saat breakdown — konfirmasi kuat." : "")
    );
    if (volConfirm) score -= 0.5;
  }

  // Pola candlestick
  for (const p of patterns) {
    if (p.bias === "bullish") {
      score += 0.5;
      bullish.push(`Pola candlestick ${p.name}: ${p.note}`);
    } else if (p.bias === "bearish") {
      score -= 0.5;
      bearish.push(`Pola candlestick ${p.name}: ${p.note}`);
    }
  }

  // Volume trend memperkuat arah
  if (volumeTrend === "meningkat" && score > 0) {
    score += 0.5;
    bullish.push("Volume rata-rata sedang meningkat, mendukung pergerakan naik.");
  } else if (volumeTrend === "meningkat" && score < 0) {
    score -= 0.5;
    bearish.push("Volume rata-rata sedang meningkat, mendukung tekanan jual.");
  }

  // ===== Arah sinyal =====
  const threshold = 1.5;
  const direction: Direction = score >= threshold ? "LONG" : score <= -threshold ? "SHORT" : "NEUTRAL";

  const trendLabel =
    ema9[i] > ema21[i] && ema21[i] > ema50[i]
      ? "Uptrend kuat"
      : ema9[i] < ema21[i] && ema21[i] < ema50[i]
        ? "Downtrend kuat"
        : price > ema50[i]
          ? "Cenderung bullish"
          : price < ema50[i]
            ? "Cenderung bearish"
            : "Sideways";

  // ===== Confidence =====
  let confidence = Math.round(35 + Math.min(45, Math.abs(score) * 9));
  const warnings: string[] = [];

  if (direction === "LONG" && lastRsi > 75) {
    confidence -= 10;
    warnings.push(`RSI sudah ${lastRsi.toFixed(0)} (overbought) — rawan koreksi, jangan kejar harga.`);
  }
  if (direction === "SHORT" && lastRsi < 25) {
    confidence -= 10;
    warnings.push(`RSI sudah ${lastRsi.toFixed(0)} (oversold) — rawan pantulan naik, jangan kejar harga.`);
  }
  if (volumeTrend === "menurun") {
    confidence -= 8;
    warnings.push("Volume sedang menurun — pergerakan bisa cepat kehabisan tenaga.");
  }
  const choppy = bullish.length >= 2 && bearish.length >= 2 && Math.abs(score) < 2.5;
  if (choppy) {
    confidence -= 8;
    warnings.push("Sinyal indikator saling bertentangan — pergerakan cenderung acak/choppy, lebih baik tunggu konfirmasi.");
  }
  if (isMeme) {
    confidence = Math.min(confidence, 65) - 5;
    warnings.push(
      "MEME COIN — RISIKO TINGGI: coin ini bisa pump/dump sangat cepat tanpa alasan teknikal. Gunakan ukuran posisi kecil."
    );
    if (atrPct > 6)
      warnings.push(
        `Volatilitas sangat tinggi (ATR ${atrPct.toFixed(1)}% dari harga) — pergerakan liar, SL normal mudah tersentuh.`
      );
    if (volumeTrend !== "meningkat")
      warnings.push("Volume meme coin ini sedang tidak ramai — sinyal jauh kurang bisa dipercaya.");
  }
  confidence = Math.max(5, Math.min(90, confidence));

  // ===== Entry / SL / TP =====
  const entry = price;
  const atrMult = isMeme ? 2.2 : 1.5;
  let sl: number;
  let tps: number[];
  const tpReasons: string[] = [];
  const slReasons: string[] = [];
  const long = direction !== "SHORT"; // NEUTRAL dihitung sebagai setup long tentatif

  if (long) {
    const support = supports.find((s) => entry - s < 4 * lastAtr);
    let base = support !== undefined ? support * 0.997 : entry - atrMult * lastAtr;
    // SL tidak boleh terlalu dekat (noise) atau terlalu jauh
    base = Math.min(base, entry - 0.8 * lastAtr);
    base = Math.max(base, entry - 3.5 * lastAtr);
    sl = base;
    if (support !== undefined && Math.abs(sl - support * 0.997) < 1e-12) {
      slReasons.push(
        `SL diletakkan sedikit di bawah support terdekat ${fmtPrice(support)}. Jika harga close di bawah level ini, struktur bullish dianggap gagal (setup invalid).`
      );
    } else {
      slReasons.push(
        `Tidak ada support kuat di jarak wajar, jadi SL dihitung dari volatilitas: ${atrMult}x ATR di bawah entry agar tidak mudah tersentuh noise.`
      );
    }
    slReasons.push(
      `Jarak SL ≈ ${(((entry - sl) / entry) * 100).toFixed(2)}% dari entry — batas risiko per posisi tetap terkontrol.`
    );
    if (isMeme)
      slReasons.push(
        "Karena ini meme coin yang liar, SL sengaja dibuat lebih longgar (2.2x ATR) supaya tidak kena stop-hunt wick sesaat."
      );

    const risk = entry - sl;
    const res1 = resistances[0];
    const res2 = resistances[1];
    const tp1 = res1 !== undefined && res1 < entry + 3 * risk ? res1 : entry + 1.5 * risk;
    let tp2 = res2 !== undefined && res2 < entry + 5 * risk ? res2 : entry + 2.5 * risk;
    if (tp2 <= tp1 * 1.002) tp2 = entry + 2.5 * risk;
    let tp3 = entry + 4 * risk;
    if (res2 !== undefined && res2 > tp2 * 1.005) tp3 = Math.max(tp3, res2);
    tps = [tp1, tp2, tp3];

    if (res1 !== undefined && Math.abs(tp1 - res1) < 1e-12)
      tpReasons.push(
        `TP1 di resistance terdekat ${fmtPrice(res1)} — area supply di mana seller biasanya muncul; amankan sebagian profit di sini.`
      );
    else tpReasons.push("TP1 ditempatkan pada 1.5x risiko — target konservatif yang realistis untuk sekuritisasi profit awal.");
    if (res2 !== undefined && Math.abs(tp2 - res2) < 1e-12)
      tpReasons.push(`TP2 di resistance/high berikutnya ${fmtPrice(res2)} — target lanjutan jika breakout berlanjut.`);
    else tpReasons.push("TP2 pada 2.5x risiko — menjaga risk:reward tetap masuk akal.");
    tpReasons.push("TP3 adalah target ekstensi (±4x risiko) jika momentum breakout benar-benar kuat — biarkan sisa posisi berjalan.");
  } else {
    const resistance = resistances.find((r) => r - entry < 4 * lastAtr);
    let base = resistance !== undefined ? resistance * 1.003 : entry + atrMult * lastAtr;
    base = Math.max(base, entry + 0.8 * lastAtr);
    base = Math.min(base, entry + 3.5 * lastAtr);
    sl = base;
    if (resistance !== undefined && Math.abs(sl - resistance * 1.003) < 1e-12) {
      slReasons.push(
        `SL diletakkan sedikit di atas resistance terdekat ${fmtPrice(resistance)}. Jika harga close di atas level ini, tekanan jual dianggap gagal (setup invalid).`
      );
    } else {
      slReasons.push(
        `Tidak ada resistance kuat di jarak wajar, jadi SL dihitung dari volatilitas: ${atrMult}x ATR di atas entry agar tidak mudah tersentuh noise.`
      );
    }
    slReasons.push(
      `Jarak SL ≈ ${(((sl - entry) / entry) * 100).toFixed(2)}% dari entry — batas risiko per posisi tetap terkontrol.`
    );
    if (isMeme)
      slReasons.push(
        "Karena ini meme coin yang liar, SL sengaja dibuat lebih longgar (2.2x ATR) supaya tidak kena short-squeeze wick sesaat."
      );

    const risk = sl - entry;
    const sup1 = supports[0];
    const sup2 = supports[1];
    const tp1 = sup1 !== undefined && sup1 > entry - 3 * risk ? sup1 : entry - 1.5 * risk;
    let tp2 = sup2 !== undefined && sup2 > entry - 5 * risk ? sup2 : entry - 2.5 * risk;
    if (tp2 >= tp1 * 0.998) tp2 = entry - 2.5 * risk;
    let tp3 = entry - 4 * risk;
    if (sup2 !== undefined && sup2 < tp2 * 0.995) tp3 = Math.min(tp3, sup2);
    tps = [tp1, tp2, tp3];

    if (sup1 !== undefined && Math.abs(tp1 - sup1) < 1e-12)
      tpReasons.push(
        `TP1 di support terdekat ${fmtPrice(sup1)} — area demand di mana buyer biasanya muncul; amankan sebagian profit di sini.`
      );
    else tpReasons.push("TP1 ditempatkan pada 1.5x risiko — target konservatif yang realistis untuk sekuritisasi profit awal.");
    if (sup2 !== undefined && Math.abs(tp2 - sup2) < 1e-12)
      tpReasons.push(`TP2 di support/low berikutnya ${fmtPrice(sup2)} — target lanjutan jika breakdown berlanjut.`);
    else tpReasons.push("TP2 pada 2.5x risiko — menjaga risk:reward tetap masuk akal.");
    tpReasons.push("TP3 adalah target ekstensi (±4x risiko) jika tekanan jual benar-benar kuat — biarkan sisa posisi berjalan.");
  }

  // Catatan area psikologis (angka bulat) di sekitar TP
  for (let t = 0; t < tps.length; t++) {
    const round = nearRoundLevel(tps[t]);
    if (round !== null) {
      tpReasons.push(
        `TP${t + 1} berada dekat angka psikologis ${fmtPrice(round)} — angka bulat sering jadi area tarik-menarik harga.`
      );
      break;
    }
  }

  const risk = Math.abs(entry - sl);
  const rr = risk > 0 ? Math.abs(tps[1] - entry) / risk : 0;

  // ===== Trendline sederhana dari 2 pivot terakhir =====
  let trendline: TrendlinePoint[] | null = null;
  const kind = score >= 0 ? "low" : "high";
  const tlPivots = pivots.filter((p) => p.kind === kind).slice(-2);
  if (tlPivots.length === 2 && tlPivots[1].index > tlPivots[0].index) {
    const [a, b] = tlPivots;
    const rising = b.price > a.price;
    if ((kind === "low" && rising) || (kind === "high" && !rising)) {
      const slope = (b.price - a.price) / (b.index - a.index);
      const endValue = b.price + slope * (n - 1 - b.index);
      trendline = [
        { time: a.time, value: a.price },
        { time: candles[n - 1].time, value: endValue },
      ];
    }
  }

  const reasons = direction === "SHORT" ? bearish : bullish;
  const caveats = direction === "SHORT" ? bullish : bearish;

  return {
    direction,
    score: Math.round(score * 10) / 10,
    confidence,
    entry,
    sl,
    tps,
    rr: Math.round(rr * 100) / 100,
    reasons,
    caveats,
    tpReasons,
    slReasons,
    warnings,
    supports: supports.slice(0, 3),
    resistances: resistances.slice(0, 3),
    trendline,
    snapshot: {
      price,
      rsi: lastRsi,
      ema9: ema9[i],
      ema21: ema21[i],
      ema50: ema50[i],
      macd: macd[i],
      macdSignal: signal[i],
      macdHist: hist[i],
      atr: lastAtr,
      atrPct,
      trend: trendLabel,
      volumeTrend,
      patterns,
    },
  };
}
