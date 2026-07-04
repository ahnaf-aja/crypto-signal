import type { Metadata, Viewport } from "next";
import "./globals.css";
import { MarketProvider } from "@/components/MarketProvider";
import Shell from "@/components/Shell";

export const metadata: Metadata = {
  title: "CryptoSignal — Analisa Crypto Realtime",
  description:
    "Dashboard analisa teknikal crypto realtime dengan sinyal Long/Short, entry, take profit, dan stop loss.",
};

export const viewport: Viewport = {
  themeColor: "#0B0E11",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className="dark">
      <body>
        <MarketProvider>
          <Shell>{children}</Shell>
        </MarketProvider>
      </body>
    </html>
  );
}
