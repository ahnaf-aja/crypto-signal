import {
  Candle,
  atrSeries,
  clusterLevels,
  emaSeries,
  findPivots,
  macdSeries,
  rsiSeries,
  smaSeries,
} from "./indicators";
import { Category } from "./coins";
import { Direction } from "./analysis";
import { fmtPrice } from "./format";

export type TfDir = "bull" | "bear" | "side";

// Ringkasan kondisi satu timeframe
export interface TfSummary {
  label: string; // D1 / H4 / H1 / M15
  dir: TfDir;
  score: number;
  confidence: number;
  trendLabel: string;
  emaLabel: string;
  rsiValue: number;
  rsiLabel: string;
  macdLabel: string;
  volumeLabel: "Kuat" | "Lemah" | "Netral";
  status: string;
  supports: number[];
  resistances: number[];
  breakout: boolean;
  breakdown: boolean;
  ema21: number;
  atr: number;
  atrPct: number;
  price: number;
}

// Bentuk minimal yang dibutuhkan SignalPanel — dipenuhi oleh Analysis lama maupun MtfResult
export interface Recommendation {
  direction: Direction;
  score: number;
  confidence: number;
  entry: number;
  sl: number;
  tps: number[];
  rr: number;
  reasons: string[];
  caveats: string[];
  tpReasons: string[];
  slReasons: string[];
  warnings: string[];
  finalSignal?: string;
  strength?: string;
}

export interface MtfResult extends Recommendation {
  perTf: TfSummary[]; // urutan tampil: D1, H4, H1, M15
  bias: Direction;
  strength: "Strong" | "Medium" | "Weak" | "—";
  finalSignal: string;
  longScore: number; // 0-100
  shortScore: number; // 0-100
  entryType: string;
  summaryNote: string;
}

export const TF_ORDER = [
  { interval: "1d", label: "D1", weight: 3, limit: 250 },
  { interval: "4h", label: "H4", weight: 2.5, limit: 300 },
  { interval: "1h", label: "H1", weight: 2, limit: 300 },
  { interval: "15m", label: "M15", weight: 1.5, limit: 300 },
] as const;

// ===== Analisa satu timeframe =====
export function analyzeTimeframe(
  candles: Candle[],
  category: Category,
  label: string,
  entryTf = false
): TfSummary | null {
  if (!candles || candles.length < 60) return null;
  const n = candles.length;
  const i = n - 1;
  const closes = candles.map((c) => c.close);
  const vols = candles.map((c) => c.volume);
  const price = closes[i];
  const isMeme = category === "meme";

  const ema9 = emaSeries(closes, 9);
  const ema21 = emaSeries(closes, 21);
  const ema50 = emaSeries(closes, 50);
  const ema200 = n >= 210 ? emaSeries(closes, 200) : null;
  const rsi = rsiSeries(closes, 14);
  const lastRsi = rsi[i] ?? 50;
  const { macd, signal, hist } = macdSeries(closes);
  const atr = atrSeries(candles, 14);
  const lastAtr = atr[i] ?? price * 0.02;
  const atrPct = (lastAtr / price) * 100;

  const volSma20 = smaSeries(vols, 20);
  const volSma5 = smaSeries(vols, 5);
  const volRatio =
    isFinite(volSma5[i]) && isFinite(volSma20[i]) && volSma20[i] > 0
      ? volSma5[i] / volSma20[i]
      : 1;
  const volumeLabel: TfSummary["volumeLabel"] =
    volRatio > 1.2 ? "Kuat" : volRatio < 0.8 ? "Lemah" : "Netral";

  // Skoring arah: EMA 9/21/50(/200), posisi harga, MACD, RSI, breakout, volume
  let score = 0;
  if (ema9[i] > ema21[i] && ema21[i] > ema50[i]) score += 1;
  else if (ema9[i] < ema21[i] && ema21[i] < ema50[i]) score -= 1;
  score += price > ema50[i] ? 0.75 : -0.75;
  if (ema200) {
    score += price > ema200[i] ? 0.5 : -0.5;
    score += ema50[i] > ema200[i] ? 0.5 : -0.5;
  }
  score += macd[i] > signal[i] ? 0.75 : -0.75;
  const j3 = Math.max(0, i - 3);
  const macdCrossUp = macd[i] > signal[i] && macd[j3] <= signal[j3];
  const macdCrossDown = macd[i] < signal[i] && macd[j3] >= signal[j3];
  if (hist[i] > hist[i - 1] && hist[i - 1] > hist[i - 2]) score += 0.4;
  else if (hist[i] < hist[i - 1] && hist[i - 1] < hist[i - 2]) score -= 0.4;
  if (lastRsi >= 55) score += 0.4;
  else if (lastRsi <= 45) score -= 0.4;

  const lookback = candles.slice(Math.max(0, n - 22), n - 1);
  const recentHigh = Math.max(...lookback.map((c) => c.high));
  const recentLow = Math.min(...lookback.map((c) => c.low));
  const lastVol = vols[n - 2] ?? vols[i];
  const volConfirm = isFinite(volSma20[i]) && volSma20[i] > 0 && lastVol > 1.4 * volSma20[i];
  const breakout = price > recentHigh;
  const breakdown = price < recentLow;
  if (breakout) score += 1 + (volConfirm ? 0.4 : 0);
  else if (breakdown) score -= 1 + (volConfirm ? 0.4 : 0);
  if (volRatio > 1.2) score += score > 0 ? 0.4 : score < 0 ? -0.4 : 0;

  const dir: TfDir = score >= 1.5 ? "bull" : score <= -1.5 ? "bear" : "side";

  // Label kondisi per indikator
  const trendLabel = dir === "bull" ? "Bullish" : dir === "bear" ? "Bearish" : "Sideways";
  const emaLabel = ema200
    ? price > ema50[i] && price > ema200[i]
      ? "Di atas EMA"
      : price < ema50[i] && price < ema200[i]
        ? "Di bawah EMA"
        : "Campuran"
    : price > ema50[i]
      ? "Di atas EMA"
      : "Di bawah EMA";
  let rsiLabel: string;
  if (lastRsi > 70) rsiLabel = "Overbought";
  else if (lastRsi < 30) rsiLabel = "Oversold";
  else if (
    (dir === "bull" && lastRsi >= 45 && lastRsi <= 70) ||
    (dir === "bear" && lastRsi >= 30 && lastRsi <= 55)
  )
    rsiLabel = entryTf ? "Entry Ready" : "Sehat";
  else rsiLabel = "Netral";
  const macdLabel =
    macd[i] > signal[i]
      ? macdCrossUp
        ? "Bullish Cross"
        : "Bullish"
      : macdCrossDown
        ? "Bearish Cross"
        : "Bearish";

  let confidence = 35 + Math.min(45, Math.abs(score) * 9);
  if (volumeLabel === "Lemah") confidence -= 8;
  if ((dir === "bull" && lastRsi > 75) || (dir === "bear" && lastRsi < 25)) confidence -= 8;
  if (isMeme) confidence = Math.min(confidence, 65) - 5;
  confidence = Math.round(Math.max(5, Math.min(90, confidence)));

  const status =
    dir === "bull"
      ? entryTf
        ? "Long Entry Valid"
        : "Valid Long"
      : dir === "bear"
        ? entryTf
          ? "Short Entry Valid"
          : "Valid Short"
        : entryTf
          ? "Wait"
          : "Sideways";

  const pivots = findPivots(candles.slice(0, n - 1), 3);
  const highLevels = clusterLevels(pivots.filter((p) => p.kind === "high").map((p) => p.price));
  const lowLevels = clusterLevels(pivots.filter((p) => p.kind === "low").map((p) => p.price));

  return {
    label,
    dir,
    score: Math.round(score * 10) / 10,
    confidence,
    trendLabel,
    emaLabel,
    rsiValue: lastRsi,
    rsiLabel,
    macdLabel,
    volumeLabel,
    status,
    supports: lowLevels.filter((l) => l < price * 0.999).sort((a, b) => b - a).slice(0, 3),
    resistances: highLevels.filter((l) => l > price * 1.001).sort((a, b) => a - b).slice(0, 3),
    breakout,
    breakdown,
    ema21: ema21[i],
    atr: lastAtr,
    atrPct,
    price,
  };
}

// ===== Trade plan scalping dari struktur M15 (+ level H1 untuk TP) =====
function buildPlan(
  m15Candles: Candle[],
  m15: TfSummary,
  h1: TfSummary,
  long: boolean,
  isMeme: boolean
) {
  const entry = m15.price;
  const atr = m15.atr;
  const atrMult = isMeme ? 2.2 : 1.5;
  const tpReasons: string[] = [];
  const slReasons: string[] = [];
  let entryType = "Momentum trend M15";
  let entryReason = "Entry mengikuti momentum trend M15 saat ini di harga pasar.";
  let sl: number;
  let tps: number[];

  const recent = m15Candles.slice(-13, -1);

  if (long) {
    const sup = m15.supports.find((s) => entry - s < 4 * atr);
    const swingLow = recent.length ? Math.min(...recent.map((c) => c.low)) : entry - atrMult * atr;
    const anchor = sup ?? swingLow;
    let base = anchor * 0.997;
    base = Math.min(base, entry - 0.8 * atr);
    base = Math.max(base, entry - 3.5 * atr);
    sl = base;
    if (sup !== undefined)
      slReasons.push(
        `SL sedikit di bawah support M15 terdekat ${fmtPrice(sup)} — jika harga close di bawahnya, struktur scalping long dianggap gagal (area invalidasi).`
      );
    else
      slReasons.push(
        `SL di bawah swing low M15 terakhir ${fmtPrice(swingLow)} — low tersebut adalah batas invalidasi setup scalping ini.`
      );
    slReasons.push(
      `Jarak SL ≈ ${(((entry - sl) / entry) * 100).toFixed(2)}% dari entry, dibatasi 0.8–3.5x ATR M15 agar tidak kena noise tapi risiko tetap terkontrol.`
    );
    if (isMeme)
      slReasons.push(
        "Karena ini meme coin yang liar, SL memakai buffer volatilitas lebih longgar (2.2x ATR) agar tidak kena stop-hunt wick sesaat."
      );

    const risk = entry - sl;
    const r1 = m15.resistances[0];
    const h1Res = h1.resistances.filter((r) => r > entry);
    const tp1 = r1 !== undefined && r1 < entry + 3 * risk ? r1 : entry + 1.2 * risk;
    const tp2Cands = [m15.resistances[1], h1Res[0]]
      .filter((v): v is number => v !== undefined && v > tp1 * 1.002 && v < entry + 5 * risk)
      .sort((a, b) => a - b);
    const tp2 = tp2Cands[0] ?? entry + 2 * risk;
    const tp3Cands = h1Res.filter((v) => v > tp2 * 1.005);
    const tp3 = tp3Cands[0] ?? entry + 3.5 * risk;
    tps = [tp1, tp2, Math.max(tp3, tp2 * 1.002)];

    if (r1 !== undefined && Math.abs(tp1 - r1) < 1e-12)
      tpReasons.push(
        `TP1 di resistance M15 terdekat ${fmtPrice(r1)} — target scalping tercepat; amankan sebagian profit di sini.`
      );
    else tpReasons.push("TP1 pada 1.2x risiko — target scalping cepat dan realistis untuk mengamankan profit awal.");
    if (tp2Cands[0] !== undefined)
      tpReasons.push(
        `TP2 di resistance berikutnya ${fmtPrice(tp2)} (struktur M15/H1) — area supply lanjutan jika momentum berlanjut.`
      );
    else tpReasons.push("TP2 pada 2x risiko — menjaga risk:reward scalping tetap sehat.");
    if (tp3Cands[0] !== undefined)
      tpReasons.push(`TP3 di resistance H1 ${fmtPrice(tps[2])} — target maksimal jika trend H1 ikut terdorong.`);
    else tpReasons.push("TP3 target ekstensi (±3.5x risiko) jika breakout benar-benar kuat — biarkan sisa posisi berjalan.");

    if (m15.breakout) {
      entryType = "Breakout resistance M15";
      entryReason = "Harga baru saja breakout di atas high 20 candle M15 — entry mengikuti arah breakout.";
    } else if (Math.abs(entry - m15.ema21) <= 0.35 * atr) {
      entryType = "Pullback ke EMA 21 M15";
      entryReason = "Harga sedang pullback menempel EMA 21 M15 dalam trend naik — area ideal untuk entry long dengan risiko kecil.";
    } else if (sup !== undefined && entry - sup <= 0.6 * atr) {
      entryType = "Retest support M15";
      entryReason = `Harga sedang retest area support M15 ${fmtPrice(sup)} — entry dekat support membuat SL pendek dan RR lebih baik.`;
    }
  } else {
    const res = m15.resistances.find((r) => r - entry < 4 * atr);
    const swingHigh = recent.length ? Math.max(...recent.map((c) => c.high)) : entry + atrMult * atr;
    const anchor = res ?? swingHigh;
    let base = anchor * 1.003;
    base = Math.max(base, entry + 0.8 * atr);
    base = Math.min(base, entry + 3.5 * atr);
    sl = base;
    if (res !== undefined)
      slReasons.push(
        `SL sedikit di atas resistance M15 terdekat ${fmtPrice(res)} — jika harga close di atasnya, struktur scalping short dianggap gagal (area invalidasi).`
      );
    else
      slReasons.push(
        `SL di atas swing high M15 terakhir ${fmtPrice(swingHigh)} — high tersebut adalah batas invalidasi setup scalping ini.`
      );
    slReasons.push(
      `Jarak SL ≈ ${(((sl - entry) / entry) * 100).toFixed(2)}% dari entry, dibatasi 0.8–3.5x ATR M15 agar tidak kena noise tapi risiko tetap terkontrol.`
    );
    if (isMeme)
      slReasons.push(
        "Karena ini meme coin yang liar, SL memakai buffer volatilitas lebih longgar (2.2x ATR) agar tidak kena squeeze wick sesaat."
      );

    const risk = sl - entry;
    const s1 = m15.supports[0];
    const h1Sup = h1.supports.filter((s) => s < entry);
    const tp1 = s1 !== undefined && s1 > entry - 3 * risk ? s1 : entry - 1.2 * risk;
    const tp2Cands = [m15.supports[1], h1Sup[0]]
      .filter((v): v is number => v !== undefined && v < tp1 * 0.998 && v > entry - 5 * risk)
      .sort((a, b) => b - a);
    const tp2 = tp2Cands[0] ?? entry - 2 * risk;
    const tp3Cands = h1Sup.filter((v) => v < tp2 * 0.995);
    const tp3 = tp3Cands[0] ?? entry - 3.5 * risk;
    tps = [tp1, tp2, Math.min(tp3, tp2 * 0.998)];

    if (s1 !== undefined && Math.abs(tp1 - s1) < 1e-12)
      tpReasons.push(
        `TP1 di support M15 terdekat ${fmtPrice(s1)} — area demand tercepat; amankan sebagian profit di sini.`
      );
    else tpReasons.push("TP1 pada 1.2x risiko — target scalping cepat dan realistis untuk mengamankan profit awal.");
    if (tp2Cands[0] !== undefined)
      tpReasons.push(
        `TP2 di support berikutnya ${fmtPrice(tp2)} (struktur M15/H1) — area demand lanjutan jika tekanan jual berlanjut.`
      );
    else tpReasons.push("TP2 pada 2x risiko — menjaga risk:reward scalping tetap sehat.");
    if (tp3Cands[0] !== undefined)
      tpReasons.push(`TP3 di support H1 ${fmtPrice(tps[2])} — target maksimal jika trend H1 ikut tertekan.`);
    else tpReasons.push("TP3 target ekstensi (±3.5x risiko) jika breakdown benar-benar kuat — biarkan sisa posisi berjalan.");

    if (m15.breakdown) {
      entryType = "Breakdown support M15";
      entryReason = "Harga baru saja breakdown di bawah low 20 candle M15 — entry mengikuti arah breakdown.";
    } else if (Math.abs(entry - m15.ema21) <= 0.35 * atr) {
      entryType = "Pullback ke EMA 21 M15";
      entryReason = "Harga sedang pullback naik menempel EMA 21 M15 dalam trend turun — area ideal untuk entry short dengan risiko kecil.";
    } else if (res !== undefined && res - entry <= 0.6 * atr) {
      entryType = "Rejection resistance M15";
      entryReason = `Harga sedang menguji resistance M15 ${fmtPrice(res)} dan tertahan — entry dekat resistance membuat SL pendek dan RR lebih baik.`;
    }
  }

  const risk = Math.abs(entry - sl);
  const rr = risk > 0 ? Math.round((Math.abs(tps[1] - entry) / risk) * 100) / 100 : 0;
  return { entry, sl, tps, rr, entryType, entryReason, tpReasons, slReasons };
}

// ===== Kombinasi 4 timeframe menjadi satu rekomendasi =====
export function combineMtf(args: {
  m15: TfSummary;
  h1: TfSummary;
  h4: TfSummary;
  d1: TfSummary;
  m15Candles: Candle[];
  category: Category;
}): MtfResult {
  const { m15, h1, h4, d1, m15Candles, category } = args;
  const isMeme = category === "meme";
  const perTf = [d1, h4, h1, m15];
  const weights = [3, 2.5, 2, 1.5];
  const totalW = weights.reduce((a, b) => a + b, 0);

  const dirVal = (d: TfDir) => (d === "bull" ? 1 : d === "bear" ? -1 : 0);
  const weighted = perTf.reduce((s, tf, k) => s + weights[k] * dirVal(tf.dir), 0);
  const bullCount = perTf.filter((t) => t.dir === "bull").length;
  const bearCount = perTf.filter((t) => t.dir === "bear").length;
  const htf = [d1, h4, h1];
  const htfBull = htf.filter((t) => t.dir === "bull").length;
  const htfBear = htf.filter((t) => t.dir === "bear").length;

  const clamp3 = (v: number) => Math.max(-3, Math.min(3, v));
  const longScore = Math.round(
    (perTf.reduce((s, tf, k) => s + weights[k] * Math.max(0, clamp3(tf.score)), 0) / (totalW * 3)) * 100
  );
  const shortScore = Math.round(
    (perTf.reduce((s, tf, k) => s + weights[k] * Math.max(0, -clamp3(tf.score)), 0) / (totalW * 3)) * 100
  );

  let bias: Direction = "NEUTRAL";
  let strength: MtfResult["strength"] = "—";
  const warnings: string[] = [];
  let summaryNote = "";
  const counterLong = m15.dir === "bull" && htfBear >= 2;
  const counterShort = m15.dir === "bear" && htfBull >= 2;
  const waitingLong = htfBull >= 2 && htfBear === 0 && m15.dir !== "bull";
  const waitingShort = htfBear >= 2 && htfBull === 0 && m15.dir !== "bear";

  if (bullCount === 4) {
    bias = "LONG";
    strength = "Strong";
    summaryNote =
      "Semua timeframe (D1, H4, H1, M15) valid bullish dan searah — sinyal Long dengan validitas tertinggi.";
  } else if (bearCount === 4) {
    bias = "SHORT";
    strength = "Strong";
    summaryNote =
      "Semua timeframe (D1, H4, H1, M15) valid bearish dan searah — sinyal Short dengan validitas tertinggi.";
  } else if (m15.dir === "bull" && h1.dir === "bull" && (h4.dir === "bull" || d1.dir === "bull") && bearCount === 0) {
    bias = "LONG";
    strength = "Medium";
    summaryNote =
      "M15 dan H1 bullish, sebagian timeframe besar mendukung dan tidak ada yang bearish — Long valid tapi bukan kekuatan penuh.";
  } else if (m15.dir === "bear" && h1.dir === "bear" && (h4.dir === "bear" || d1.dir === "bear") && bullCount === 0) {
    bias = "SHORT";
    strength = "Medium";
    summaryNote =
      "M15 dan H1 bearish, sebagian timeframe besar mendukung dan tidak ada yang bullish — Short valid tapi bukan kekuatan penuh.";
  } else if (counterLong) {
    summaryNote =
      "M15 bullish tapi mayoritas timeframe besar bearish — sinyal saling bertentangan, tidak layak confidence tinggi.";
    warnings.push(
      "⚠️ M15 bullish tapi H1/H4/D1 bearish — entry Long berisiko tinggi karena melawan trend besar. Kemungkinan hanya pantulan sesaat (dead cat bounce)."
    );
  } else if (counterShort) {
    summaryNote =
      "M15 bearish tapi mayoritas timeframe besar bullish — sinyal saling bertentangan, tidak layak confidence tinggi.";
    warnings.push(
      "⚠️ M15 bearish tapi H1/H4/D1 bullish — entry Short berisiko tinggi karena melawan trend besar. Kemungkinan hanya koreksi sesaat dalam uptrend."
    );
  } else if (waitingLong) {
    summaryNote =
      "Trend besar (H1/H4/D1) condong bullish tapi M15 belum memberi trigger entry — tunggu konfirmasi bullish di M15 sebelum masuk.";
  } else if (waitingShort) {
    summaryNote =
      "Trend besar (H1/H4/D1) condong bearish tapi M15 belum memberi trigger entry — tunggu konfirmasi bearish di M15 sebelum masuk.";
  } else {
    summaryNote =
      "Timeframe tidak searah dan tidak ada mayoritas yang jelas — kondisi mixed, lebih aman menunggu sampai struktur searah.";
  }

  // Confidence gabungan (rata-rata berbobot per-TF + penyesuaian keselarasan)
  const avgConf = perTf.reduce((s, tf, k) => s + weights[k] * tf.confidence, 0) / totalW;
  let confidence: number;
  if (strength === "Strong") confidence = Math.min(88, avgConf + 12);
  else if (strength === "Medium") confidence = Math.min(72, avgConf + 4);
  else confidence = Math.min(counterLong || counterShort ? 35 : 40, avgConf - 8);
  if (strength === "Medium" && avgConf < 45) {
    strength = "Weak";
    confidence -= 5;
  }
  if (isMeme) confidence = Math.min(confidence, 60);
  confidence = Math.round(Math.max(5, Math.min(90, confidence)));

  // Sinyal akhir untuk scanner/badge
  let finalSignal: string;
  if (bias === "LONG") finalSignal = strength === "Strong" ? "Strong Long" : strength === "Medium" ? "Medium Long" : "Weak Long";
  else if (bias === "SHORT") finalSignal = strength === "Strong" ? "Strong Short" : strength === "Medium" ? "Medium Short" : "Weak Short";
  else if (counterLong || counterShort) finalSignal = "Mixed Signal";
  else if ((isMeme && m15.volumeLabel === "Lemah" && confidence < 30) || confidence < 18) finalSignal = "Avoid";
  else if (waitingLong || waitingShort) finalSignal = "Wait";
  else if (bullCount === 0 && bearCount === 0) finalSignal = "Wait";
  else finalSignal = "Mixed Signal";

  // Trade plan dari struktur M15; jika NEUTRAL, plan tentatif mengikuti arah dominan
  const planLong = bias === "LONG" || (bias === "NEUTRAL" && weighted >= 0);
  const plan = buildPlan(m15Candles, m15, h1, planLong, isMeme);

  // Alasan & catatan per timeframe
  const tfLine = (tf: TfSummary) =>
    `${tf.label}: ${tf.trendLabel} — harga ${tf.emaLabel.toLowerCase()}, MACD ${tf.macdLabel}, RSI ${tf.rsiValue.toFixed(0)} (${tf.rsiLabel}), volume ${tf.volumeLabel.toLowerCase()}.`;
  const wantDir: TfDir | null = bias === "LONG" ? "bull" : bias === "SHORT" ? "bear" : null;
  let reasons: string[];
  let caveats: string[];
  if (wantDir) {
    reasons = [plan.entryReason, ...perTf.filter((t) => t.dir === wantDir).map(tfLine)];
    caveats = perTf.filter((t) => t.dir !== wantDir).map(tfLine);
  } else {
    reasons = perTf.map(tfLine);
    caveats = [];
  }

  // Peringatan tambahan
  if (m15.volumeLabel === "Lemah" && bias !== "NEUTRAL")
    warnings.push("Volume M15 sedang lemah — sinyal scalping kurang meyakinkan, tunggu volume masuk.");
  if (isMeme) {
    warnings.push(
      "MEME COIN — RISIKO TINGGI: bisa pump/dump sangat cepat tanpa alasan teknikal. Gunakan ukuran posisi kecil."
    );
    if (m15.atrPct > 2.5)
      warnings.push(
        `Volatilitas M15 sangat tinggi (ATR ${m15.atrPct.toFixed(1)}% per candle) — pergerakan liar, SL normal mudah tersentuh.`
      );
  }

  return {
    perTf,
    bias,
    direction: bias,
    strength,
    finalSignal,
    score: Math.round(weighted * 10) / 10,
    confidence,
    longScore,
    shortScore,
    entry: plan.entry,
    sl: plan.sl,
    tps: plan.tps,
    rr: plan.rr,
    entryType: plan.entryType,
    reasons,
    caveats,
    tpReasons: plan.tpReasons,
    slReasons: plan.slReasons,
    warnings,
    summaryNote,
  };
}
