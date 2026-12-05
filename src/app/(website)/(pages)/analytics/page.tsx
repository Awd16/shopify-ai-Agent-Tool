"use client";

import React, { useEffect, useState } from "react";

interface AnalyticsKPIs {
  totalProducts: number;
  activeProducts: number;
  draftProducts: number;
  totalInventoryUnits: number;
  totalOrders: number;
  totalRevenue: number;
  averageOrderValue: number;
}

interface TopProductRow {
  title: string;
  unitsSold: number;
  revenue: number;
  status: string;
}

export default function AnalyticsPage() {
  const [kpis, setKpis] = useState<AnalyticsKPIs | null>(null);
  const [currency, setCurrency] = useState("USD");
  const [topProducts, setTopProducts] = useState<TopProductRow[]>([]);
  const [ordersRestricted, setOrdersRestricted] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadLiveAnalytics() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/analytics", { cache: "no-store" });
      const data = await res.json();

      if (!res.ok || !data?.success) {
        setError(data?.error || "Failed to load live Shopify analytics.");
        return;
      }

      setKpis(data.kpis);
      setCurrency(data.currency || "USD");
      setTopProducts(Array.isArray(data.topProducts) ? data.topProducts : []);
      setOrdersRestricted(Boolean(data.ordersRestricted));
      setUpdatedAt(
        data.updatedAt ? new Date(data.updatedAt).toLocaleTimeString() : null
      );
    } catch {
      setError("Network error while fetching live store analytics.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadLiveAnalytics();
  }, []);

  return (
    <main className="min-h-screen bg-[#070b0a] text-zinc-100">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-6">
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/[0.08] bg-[#0c1210] p-5">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl font-bold text-white sm:text-2xl">
                Commerce Analytics
              </h1>
              <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-300">
                Live Shopify Sync
              </span>
            </div>
            <p className="mt-1 text-xs text-zinc-400 sm:text-sm">
              Real-time store revenue, order volume, and catalog performance
              {updatedAt ? ` • Last synced at ${updatedAt}` : ""}.
            </p>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => void loadLiveAnalytics()}
            className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50 cursor-pointer"
          >
            {loading ? "Syncing..." : "Refresh Live Data"}
          </button>
        </section>

        {error && (
          <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-xs text-red-200 sm:text-sm">
            {error}
          </div>
        )}

        {ordersRestricted && (
          <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
            Shopify Protected Customer Data access is restricted on this dev app
            for historical orders, so order revenue shows $0 until approved—live
            product & inventory counts are active below.
          </div>
        )}

        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-white/[0.08] bg-[#0c1210] p-5 space-y-1.5">
            <div className="text-xs text-zinc-400">Live Store Revenue</div>
            <div className="text-2xl font-bold text-white">
              {loading
                ? "..."
                : `${currency} ${(kpis?.totalRevenue ?? 0).toLocaleString(
                    undefined,
                    { minimumFractionDigits: 2, maximumFractionDigits: 2 }
                  )}`}
            </div>
            <div className="text-xs font-medium text-emerald-400">
              {kpis?.totalOrders ?? 0} total orders
            </div>
          </div>

          <div className="rounded-2xl border border-white/[0.08] bg-[#0c1210] p-5 space-y-1.5">
            <div className="text-xs text-zinc-400">Average Order Value</div>
            <div className="text-2xl font-bold text-white">
              {loading
                ? "..."
                : `${currency} ${(kpis?.averageOrderValue ?? 0).toFixed(2)}`}
            </div>
            <div className="text-xs font-medium text-emerald-400">
              Calculated from live orders
            </div>
          </div>

          <div className="rounded-2xl border border-white/[0.08] bg-[#0c1210] p-5 space-y-1.5">
            <div className="text-xs text-zinc-400">Catalog Products</div>
            <div className="text-2xl font-bold text-white">
              {loading ? "..." : kpis?.totalProducts ?? 0}
            </div>
            <div className="text-xs font-medium text-emerald-400">
              {kpis?.activeProducts ?? 0} Active • {kpis?.draftProducts ?? 0}{" "}
              Draft
            </div>
          </div>

          <div className="rounded-2xl border border-white/[0.08] bg-[#0c1210] p-5 space-y-1.5">
            <div className="text-xs text-zinc-400">Total Stock Units</div>
            <div className="text-2xl font-bold text-white">
              {loading ? "..." : kpis?.totalInventoryUnits ?? 0}
            </div>
            <div className="text-xs font-medium text-emerald-400">
              Shopify Admin API Operational
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-white/[0.08] bg-[#0c1210] p-5 space-y-4">
          <h2 className="text-base font-bold text-white">
            Top Performing Store Products
          </h2>

          {loading ? (
            <p className="text-xs text-zinc-400">
              Loading live products from Shopify...
            </p>
          ) : topProducts.length === 0 ? (
            <p className="text-xs text-zinc-400">
              No products found in your Shopify store yet.
            </p>
          ) : (
            <div className="space-y-2.5">
              {topProducts.map((item, idx) => (
                <div
                  key={`${item.title}-${idx}`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#111916] px-4 py-3 text-xs sm:text-sm"
                >
                  <div className="font-semibold text-white">
                    {idx + 1}. {item.title}
                  </div>
                  <div className="flex items-center gap-4 text-xs">
                    <span className="text-zinc-400">
                      {item.unitsSold > 0
                        ? `${item.unitsSold} units sold`
                        : `Status: ${item.status}`}
                    </span>
                    <span className="font-bold text-emerald-400">
                      {currency} {item.revenue.toFixed(2)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}