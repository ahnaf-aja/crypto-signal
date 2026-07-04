export type Category = "major" | "altcoin" | "meme";

export interface CoinDef {
  symbol: string; // pair Binance, mis. BTCUSDT
  base: string; // BTC
  name: string;
  category: Category;
}

// Kategori berdasarkan base asset — dipakai untuk seluruh universe coin Binance
const MAJOR_BASES = new Set([
  "BTC", "ETH", "BNB", "SOL", "XRP", "ADA", "AVAX", "DOT", "LINK", "LTC",
  "TON", "TRX", "BCH", "XLM", "NEAR", "ATOM", "ETC", "ICP", "HBAR", "POL",
]);

const MEME_BASES = new Set([
  "DOGE", "SHIB", "PEPE", "WIF", "BONK", "FLOKI", "MEME", "BOME", "PENGU",
  "TRUMP", "MELANIA", "PNUT", "NEIRO", "TURBO", "BRETT", "POPCAT", "MOG",
  "DOGS", "1MBABYDOGE", "ACT", "MOODENG", "CHILLGUY", "BANANA", "MEW",
  "SPX", "FARTCOIN", "AI16Z", "HIPPO", "KOMA", "1000CHEEMS", "CATI", "SLERF",
]);

// Base yang dikecualikan dari universe: stablecoin & pair fiat
const EXCLUDED_BASES = new Set([
  "USDC", "TUSD", "FDUSD", "BUSD", "DAI", "USDP", "AEUR", "EUR", "EURI",
  "GBP", "TRY", "BRL", "ARS", "JPY", "MXN", "CZK", "PLN", "RON", "UAH",
  "ZAR", "USDE", "USD1", "BFUSD", "XUSD", "COP",
]);

const NAMES: Record<string, string> = {
  BTC: "Bitcoin", ETH: "Ethereum", BNB: "BNB", SOL: "Solana", XRP: "XRP",
  ADA: "Cardano", AVAX: "Avalanche", DOT: "Polkadot", LINK: "Chainlink",
  LTC: "Litecoin", TON: "Toncoin", TRX: "TRON", BCH: "Bitcoin Cash",
  XLM: "Stellar", NEAR: "NEAR Protocol", ATOM: "Cosmos", ETC: "Ethereum Classic",
  ICP: "Internet Computer", HBAR: "Hedera", POL: "Polygon", ARB: "Arbitrum",
  OP: "Optimism", APT: "Aptos", SUI: "Sui", INJ: "Injective", TIA: "Celestia",
  SEI: "Sei", FIL: "Filecoin", UNI: "Uniswap", AAVE: "Aave",
  DOGE: "Dogecoin", SHIB: "Shiba Inu", PEPE: "Pepe", WIF: "dogwifhat",
  BONK: "Bonk", FLOKI: "Floki", MEME: "Memecoin", BOME: "Book of Meme",
  PENGU: "Pudgy Penguins", PNUT: "Peanut the Squirrel", TRUMP: "Official Trump",
};

export function categoryOf(base: string): Category {
  if (MAJOR_BASES.has(base)) return "major";
  if (MEME_BASES.has(base)) return "meme";
  return "altcoin";
}

export function displayName(base: string): string {
  return NAMES[base] ?? base;
}

// Watchlist kurasi lama — masih dipakai sebagai fallback awal sebelum data universe termuat
export const WATCHLIST: CoinDef[] = [
  ...["BTC", "ETH", "BNB", "SOL", "XRP", "ADA", "AVAX", "DOT", "LINK", "LTC"],
  ...["NEAR", "ATOM", "ARB", "OP", "APT", "SUI", "INJ", "TIA", "SEI", "FIL", "UNI", "AAVE"],
  ...["DOGE", "SHIB", "PEPE", "WIF", "BONK", "FLOKI", "MEME", "BOME"],
].map((base) => ({
  symbol: `${base}USDT`,
  base,
  name: displayName(base),
  category: categoryOf(base),
}));

export const WATCH_SET = new Set(WATCHLIST.map((c) => c.symbol));
export const COIN_MAP = new Map(WATCHLIST.map((c) => [c.symbol, c]));

// Info coin untuk simbol apa pun (termasuk yang diketik bebas oleh user)
export function coinInfo(symbol: string): CoinDef {
  const found = COIN_MAP.get(symbol);
  if (found) return found;
  const base = symbol.replace(/USDT$/i, "");
  return { symbol, base, name: displayName(base), category: categoryOf(base) };
}

export const CATEGORY_LABEL: Record<Category, string> = {
  major: "Major",
  altcoin: "Altcoin",
  meme: "Meme",
};

// ===== Universe pair USDT dari ticker 24 jam Binance =====

export interface TickerRow {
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

// Filter respons /api/v3/ticker/24hr menjadi universe pair spot USDT yang layak trading:
// aktif diperdagangkan (volume minimum), bukan stablecoin/fiat, bukan leveraged token.
export function filterTickerRows(raw: any[], max = 600): TickerRow[] {
  const rows: TickerRow[] = [];
  if (!Array.isArray(raw)) return rows;
  for (const r of raw) {
    const symbol: string = r?.symbol ?? "";
    if (!symbol.endsWith("USDT")) continue;
    const base = symbol.slice(0, -4);
    if (EXCLUDED_BASES.has(base)) continue;
    if (base.length >= 5 && (base.endsWith("UP") || base.endsWith("DOWN"))) continue;
    if (base.endsWith("BULL") || base.endsWith("BEAR")) continue;
    const quoteVolume = +r.quoteVolume;
    const price = +r.lastPrice;
    if (!(quoteVolume > 100_000) || !(price > 0)) continue; // buang pair mati/spread liar
    rows.push({
      symbol,
      base,
      name: displayName(base),
      category: categoryOf(base),
      price,
      open: +r.openPrice,
      high: +r.highPrice,
      low: +r.lowPrice,
      quoteVolume,
      changePct: +r.priceChangePercent,
    });
  }
  rows.sort((a, b) => b.quoteVolume - a.quoteVolume);
  return rows.slice(0, max);
}
