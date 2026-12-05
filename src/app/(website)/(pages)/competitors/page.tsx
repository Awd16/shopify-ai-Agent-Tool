"use client";

import React, { useEffect, useState } from "react";

interface BenchmarkItem {
  id: string;
  productTitle: string;
  competitorName: string;
  ourPrice: number;
  marketPrice: number;
  difference: number;
  status: "Underpriced" | "Optimal" | "Overpriced";
  note: string;
}

function statusBadge(status: BenchmarkItem["status"]): string {
  switch (status) {
    case "Underpriced":
      return "border-emerald-500/40 bg-emerald-500/15 text-emerald-300";
    case "Optimal":
      return "border-sky-500/40 bg-sky-500/15 text-sky-300";
    case "Overpriced":
      return "border-rose-500/40 bg-rose-500/15 text-rose-300";
  }
}

export default function CompetitorsPage() {
  const [benchmarks, setBenchmarks] = useState<BenchmarkItem[]>([]);
  const [customDomains, setCustomDomains] = useState("");
  const [sourceLabel, setSourceLabel] = useState("Live Storefront JSON Sync");
  const [syncedAt, setSyncedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function runSync(domainsOverride?: string) {
    setLoading(true);
    setError(null);

    try {
      const q = (domainsOverride ?? customDomains).trim();
      const url = q
        ? `/api/competitors?domains=${encodeURIComponent(q)}`
        : "/api/competitors";

      const res = await fetch(url, { cache: "no-store" });
      const data = await res.json();

      if (!res.ok || !data?.success) {
        setError(data?.error || "Failed to sync competitor pricing.");
        return;
      }

      setBenchmarks(Array.isArray(data.benchmarks) ? data.benchmarks : []);
      setSourceLabel(data.source || "Live Sync");
      setSyncedAt(
        data.syncedAt ? new Date(data.syncedAt).toLocaleTimeString() : null
      );
    } catch {
      setError("Network error while syncing competitor prices.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void runSync();
  }, []);

  return (
    <main className="min-h-screen bg-[#070b0a] text-zinc-100">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-6">
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/[0.08] bg-[#0c1210] p-5">
          <div className="space-y-1">
            <span className="inline-block rounded-full border border-sky-500/30 bg-sky-500/10 px-2.5 py-0.5 text-[11px] font-medium text-sky-300">
              {sourceLabel}
            </span>
            <h1 className="text-xl font-bold text-white sm:text-2xl">
              Competitor Market Benchmarking
            </h1>
            <p className="text-xs text-zinc-400 sm:text-sm">
              Comparing live Shopify product prices against market benchmarks
              {syncedAt ? ` • Last Synchronized: ${syncedAt}` : ""}.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={customDomains}
              onChange={(e) => setCustomDomains(e.target.value)}
              placeholder="Competitor domains (comma-separated)"
              className="w-60 rounded-xl border border-white/[0.1] bg-[#070b0a] px-3.5 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-sky-500 focus:outline-none"
            />
            <button
              type="button"
              disabled={loading}
              onClick={() => void runSync()}
              className="rounded-xl bg-sky-500 px-4 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-sky-400 disabled:opacity-50 cursor-pointer"
            >
              {loading ? "Syncing..." : "Run Live Price Sync"}
            </button>
          </div>
        </section>

        {error && (
          <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-xs text-red-200">
            {error}
          </div>
        )}

        {loading ? (
          <div className="rounded-2xl border border-white/[0.08] bg-[#0c1210] p-6 text-xs text-zinc-400">
            Syncing live Shopify catalog and competitor prices...
          </div>
        ) : benchmarks.length === 0 ? (
          <div className="rounded-2xl border border-white/[0.08] bg-[#0c1210] p-6 text-xs text-zinc-400">
            No store products found to benchmark yet. Add a product in Shopify
            and run a sync.
          </div>
        ) : (
          <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {benchmarks.map((item) => {
              const diffFormatted =
                item.difference > 0
                  ? `+$${item.difference.toFixed(2)}`
                  : `-$${Math.abs(item.difference).toFixed(2)}`;

              return (
                <div
                  key={item.id}
                  className="rounded-2xl border border-white/[0.08] bg-[#0c1210] p-5 space-y-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="text-base font-bold text-white">
                        {item.productTitle}
                      </h2>
                      <p className="text-xs text-zinc-400">
                        Benchmark: {item.competitorName}
                      </p>
                    </div>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusBadge(
                        item.status
                      )}`}
                    >
                      {item.status}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-3 rounded-xl border border-white/[0.06] bg-[#111916] p-3 text-center">
                    <div>
                      <div className="text-[10px] uppercase tracking-wider text-zinc-400">
                        Our Price
                      </div>
                      <div className="mt-0.5 text-sm font-bold text-sky-400">
                        ${item.ourPrice.toFixed(2)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase tracking-wider text-zinc-400">
                        Market Price
                      </div>
                      <div className="mt-0.5 text-sm font-bold text-white">
                        ${item.marketPrice.toFixed(2)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase tracking-wider text-zinc-400">
                        Difference
                      </div>
                      <div
                        className={`mt-0.5 text-sm font-bold ${
                          item.difference < 0
                            ? "text-emerald-400"
                            : item.difference > 0
                            ? "text-rose-400"
                            : "text-zinc-300"
                        }`}
                      >
                        {diffFormatted}
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-zinc-300">{item.note}</p>
                </div>
              );
            })}
          </section>
        )}
      </div>
    </main>
  );
}