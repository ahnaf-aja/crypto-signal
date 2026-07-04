import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const HOSTS = ["https://data-api.binance.vision", "https://api.binance.com"];
const VALID_INTERVALS = new Set([
  "1m", "3m", "5m", "15m", "30m", "1h", "2h", "4h", "6h", "8h", "12h", "1d", "3d", "1w",
]);

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const symbol = (sp.get("symbol") ?? "BTCUSDT").toUpperCase().replace(/[^A-Z0-9]/g, "");
  const interval = VALID_INTERVALS.has(sp.get("interval") ?? "") ? sp.get("interval") : "1h";
  const limit = Math.min(1000, Math.max(50, Number(sp.get("limit")) || 300));

  for (const host of HOSTS) {
    try {
      const res = await fetch(
        `${host}/api/v3/klines?symbol=${symbol}&interval=${interval}&limit=${limit}`,
        { cache: "no-store" }
      );
      if (res.ok) return NextResponse.json(await res.json());
      if (res.status === 400)
        return NextResponse.json({ error: "Simbol tidak ditemukan" }, { status: 404 });
    } catch {
      // coba host berikutnya
    }
  }
  return NextResponse.json({ error: "Gagal mengambil data candle" }, { status: 502 });
}
