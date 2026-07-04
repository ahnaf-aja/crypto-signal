"use client";

import { ReactNode, useState } from "react";
import Sidebar from "./Sidebar";
import { useMarket } from "./MarketProvider";

export default function Shell({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const { connected } = useMarket();

  return (
    <div className="min-h-screen">
      <Sidebar open={open} onClose={() => setOpen(false)} />
      <div className="lg:pl-72">
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-line bg-bg/90 px-4 py-3 backdrop-blur lg:hidden">
          <button
            aria-label="Buka menu"
            onClick={() => setOpen(true)}
            className="rounded-md border border-line px-2.5 py-1.5 text-slate-300"
          >
            ☰
          </button>
          <span className="text-lg font-bold text-white">
            Crypto<span className="text-accent">Signal</span>
          </span>
          <span
            className={`ml-auto flex items-center gap-1.5 text-xs ${connected ? "text-up" : "text-slate-500"}`}
          >
            <span className={`h-2 w-2 rounded-full ${connected ? "bg-up animate-pulse" : "bg-slate-600"}`} />
            {connected ? "Live" : "Offline"}
          </span>
        </header>
        <main className="mx-auto max-w-7xl p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}
