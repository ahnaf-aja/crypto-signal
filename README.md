# CryptoSignal — Analisa Crypto Realtime

Dashboard analisa teknikal crypto realtime dengan sinyal Long/Short otomatis, lengkap dengan
entry price, take profit (TP1–TP3), stop loss, risk:reward, confidence level, dan penjelasan
alasan analisa dalam bahasa yang mudah dipahami.

## Fitur

- **Dashboard market realtime** — harga, perubahan 24 jam, volume, high/low, trend
  (bullish/bearish/sideways), dan kategori coin (Major / Altcoin / Meme) via WebSocket Binance.
- **Coin screener** — volume tinggi, pergerakan besar, breakout, breakdown, volatilitas tinggi,
  meme coin ramai, dan momentum kuat.
- **Halaman analisa coin** — candlestick chart realtime (TradingView Lightweight Charts) dengan
  EMA 21/50, garis support/resistance, trendline sederhana, plus pane RSI dan MACD.
- **Sinyal otomatis** — Long/Short/Wait dari kombinasi EMA, RSI, MACD, breakout/breakdown,
  volume, dan pola candlestick; entry/TP/SL dihitung dari support-resistance dan ATR.
- **Alasan analisa** — penjelasan kenapa Long/Short, kenapa TP di area itu, kenapa SL di area itu.
- **Meme Coin Mode** — peringatan risiko ekstra, SL lebih longgar berbasis volatilitas (ATR),
  confidence dibatasi maksimal, penanda pergerakan choppy/acak.
- **Cari coin bebas** — ketik simbol apa pun (mis. `PENGU`) di search bar sidebar; selama pair
  `<SIMBOL>USDT` tersedia di Binance Spot, coin bisa dianalisa.
- Responsif untuk desktop dan mobile, dark mode.

## Menjalankan

```bash
npm install
npm run dev
```

Buka http://localhost:3000.

## Sumber data

- REST: `data-api.binance.vision` (mirror data publik Binance) dengan fallback `api.binance.com`,
  diproksi lewat Next.js API Route (`/api/tickers`, `/api/klines`).
- Realtime: WebSocket `data-stream.binance.vision` (mini ticker semua simbol + kline stream per coin).
- Tidak butuh API key — semua endpoint adalah data market publik.

## Struktur

```
app/
  page.tsx               # Dashboard market + screener
  coin/[symbol]/page.tsx # Halaman analisa coin
  api/tickers/route.ts   # Proxy ticker 24 jam
  api/klines/route.ts    # Proxy data candle
components/
  MarketProvider.tsx     # Context ticker realtime (WebSocket + REST snapshot)
  Shell.tsx / Sidebar.tsx
  PriceChart.tsx         # Candlestick + EMA + entry/TP/SL/S-R/trendline
  IndicatorPanes.tsx     # Pane RSI & MACD
  SignalPanel.tsx        # Kartu rekomendasi + alasan
  CoinView.tsx           # Halaman analisa
hooks/useKlines.ts       # Fetch candle + update realtime via WS
lib/
  indicators.ts          # EMA, SMA, RSI, MACD, ATR, pivot S/R, pola candlestick
  analysis.ts            # Engine sinyal Long/Short + entry/TP/SL + alasan
  coins.ts               # Watchlist + kategori coin
  format.ts              # Format harga/persen/volume
```

## Disclaimer

Semua sinyal dihasilkan otomatis dari indikator teknikal dan **bukan nasihat finansial**.
Tidak ada auto-trading. Selalu lakukan analisa sendiri dan gunakan manajemen risiko.
