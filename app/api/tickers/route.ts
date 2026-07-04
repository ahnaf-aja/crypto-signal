import { NextResponse } from "next/server";
import { TickerRow, filterTickerRows } from "@/lib/coins";

export const dynamic = "force-dynamic";

// Mirror data publik Binance dicoba lebih dulu (lebih jarang diblokir), lalu API utama
const HOSTS = ["https://data-api.binance.vision", "https://api.binance.com"];

// Cache server-side 10 detik: respons all-tickers besar (~2000 simbol),
// tidak perlu di-fetch ulang setiap request dari tiap client.
let cache: { ts: number; data: TickerRow[] } | null = null;
const TTL = 10_000;

export async function GET() {
  if (cache && Date.now() - cache.ts < TTL) return NextResponse.json(cache.data);
  for (const host of HOSTS) {
    try {
      const res = await fetch(`${host}/api/v3/ticker/24hr`, { cache: "no-store" });
      if (res.ok) {
        const rows = filterTickerRows(await res.json(), 600);
        cache = { ts: Date.now(), data: rows };
        return NextResponse.json(rows);
      }
    } catch {
      // coba host berikutnya
    }
  }
  if (cache) return NextResponse.json(cache.data); // pakai data lama daripada error
  return NextResponse.json({ error: "Gagal mengambil data ticker" }, { status: 502 });
}
