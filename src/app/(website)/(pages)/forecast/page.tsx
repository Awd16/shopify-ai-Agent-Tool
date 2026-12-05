"use client";

import React, { useEffect, useState } from "react";

type RiskStatus = "High Risk" | "Critical Risk" | "Optimal Buffer";

interface ForecastProductRow {
  id: string;
  title: string;
  currentStock: number;
  projectedDemand: number;
  estimatedStockoutDays: number;
  riskStatus: RiskStatus;
  recommendation: string;
}

interface ForecastSummary {
  projectedRevenue: number;
  growthLabel: string;
  imminentStockouts: number;
  modelConfidence: number;
  confidenceNote: string;
}

const HORIZONS: Array<14 | 30 | 90> = [14, 30, 90];

function riskBadge(status: RiskStatus): string {
  switch (status) {
    case "Critical Risk":
      return "border-rose-500/40 bg-rose-500/15 text-rose-300";
    case "High Risk":
      return "border-amber-500/40 bg-amber-500/15 text-amber-300";
    case "Optimal Buffer":
      return "border-emerald-500/40 bg-emerald-500/15 text-emerald-300";
  }
}

export default function ForecastPage() {
  const [horizonDays, setHorizonDays] = useState<14 | 30 | 90>(30);
  const [currency, setCurrency] = useState("USD");
  const [summary, setSummary] = useState<ForecastSummary | null>(null);
  const [forecasts, setForecasts] = useState<ForecastProductRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadForecast(days: 14 | 30 | 90) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/forecast?days=${days}`, {
        cache: "no-store",
      });
      const data = await res.json();

      if (!res.ok || !data?.success) {
        setError(data?.error || "Failed to load live forecast.");
        return;
      }

      setCurrency(data.currency || "USD");
      setSummary(data.summary || null);
      setForecasts(Array.isArray(data.forecasts) ? data.forecasts : []);
    } catch {
      setError("Network error while calculating live sales & stockout forecast.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadForecast(horizonDays);
  }, [horizonDays]);

  return (
    <main className="min-h-screen bg-[#070b0a] text-zinc-100">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-6">
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/[0.08] bg-[#0c1210] p-5">
          <div>
            <span className="inline-block rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
              Live Demand & Stockout Model
            </span>
            <h1 className="mt-1.5 text-xl font-bold text-white sm:text-2xl">
              Predictive Sales & Stockout Forecaster
            </h1>
            <p className="mt-1 text-xs text-zinc-400 sm:text-sm">
              Extrapolating live Shopify inventory and sales velocity for the
              next {horizonDays} days.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {HORIZONS.map((days) => {
              const active = horizonDays === days;
              return (
                <button
                  key={days}
                  type="button"
                  onClick={() => setHorizonDays(days)}
                  className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
                    active
                      ? "bg-emerald-500 text-zinc-950"
                      : "border border-white/[0.1] bg-[#111916] text-zinc-300 hover:bg-white/[0.06]"
                  }`}
                >
                  Next {days} Days
                </button>
              );
            })}
          </div>
        </section>

        {error && (
          <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-xs text-red-200">
            {error}
          </div>
        )}

        <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-white/[0.08] bg-[#0c1210] p-5 space-y-1.5">
            <div className="text-xs text-zinc-400">
              Projected Revenue (Next {horizonDays} Days)
            </div>
            <div className="text-2xl font-bold text-white">
              {loading
                ? "..."
                : `${currency} ${(summary?.projectedRevenue ?? 0).toLocaleString(
                    undefined,
                    { minimumFractionDigits: 2, maximumFractionDigits: 2 }
                  )}`}
            </div>
            <div className="text-xs font-medium text-emerald-400">
              {summary?.growthLabel || "Live trajectory"}
            </div>
          </div>

          <div className="rounded-2xl border border-white/[0.08] bg-[#0c1210] p-5 space-y-1.5">
            <div className="text-xs text-zinc-400">Imminent Stockouts</div>
            <div className="text-2xl font-bold text-amber-400">
              {loading
                ? "..."
                : `${summary?.imminentStockouts ?? 0} ${
                    (summary?.imminentStockouts ?? 0) === 1
                      ? "Product"
                      : "Products"
                  }`}
            </div>
            <div className="text-xs font-medium text-amber-300">
              Flagged from live inventory & demand velocity
            </div>
          </div>

          <div className="rounded-2xl border border-white/[0.08] bg-[#0c1210] p-5 space-y-1.5">
            <div className="text-xs text-zinc-400">Model Confidence</div>
            <div className="text-2xl font-bold text-sky-400">
              {loading ? "..." : `${summary?.modelConfidence ?? 80}%`}
            </div>
            <div className="text-xs font-medium text-zinc-400">
              {summary?.confidenceNote || "Live store telemetry"}
            </div>
          </div>
        </section>

        <section className="overflow-x-auto rounded-2xl border border-white/[0.08] bg-[#0c1210]">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="border-b border-white/[0.08] text-[11px] uppercase tracking-wider text-zinc-400">
              <tr>
                <th className="px-4 py-3.5">Product Name</th>
                <th className="px-4 py-3.5">Current Stock</th>
                <th className="px-4 py-3.5">Projected Demand</th>
                <th className="px-4 py-3.5">Est. Stockout</th>
                <th className="px-4 py-3.5">Risk Status</th>
                <th className="px-4 py-3.5">Automated Recommendation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-zinc-400">
                    Calculating live inventory forecast from Shopify...
                  </td>
                </tr>
              ) : forecasts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-zinc-400">
                    No products found in your store to forecast.
                  </td>
                </tr>
              ) : (
                forecasts.map((row) => (
                  <tr key={row.id} className="hover:bg-white/[0.02]">
                    <td className="px-4 py-3.5 font-semibold text-white">
                      {row.title}
                    </td>
                    <td className="px-4 py-3.5 text-zinc-200">
                      {row.currentStock} units
                    </td>
                    <td className="px-4 py-3.5 font-semibold text-sky-400">
                      {row.projectedDemand} units
                    </td>
                    <td className="px-4 py-3.5 text-zinc-300">
                      {row.estimatedStockoutDays} days
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-medium ${riskBadge(
                          row.riskStatus
                        )}`}
                      >
                        {row.riskStatus}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-zinc-300">
                      {row.recommendation}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </section>
      </div>
    </main>
  );
}