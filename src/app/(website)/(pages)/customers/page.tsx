"use client";

import React, { useEffect, useMemo, useState } from "react";

type RfmTier =
  | "VIP Champion"
  | "Loyal Customer"
  | "At Risk"
  | "Lost / Churned";

interface SegmentedCustomer {
  id: string;
  name: string;
  email: string;
  ordersCount: number;
  totalSpent: number;
  recencyDays: number;
  recencyLabel: string;
  tier: RfmTier;
  retentionStrategy: string;
}

const TIER_FILTERS: Array<"All" | RfmTier> = [
  "All",
  "VIP Champion",
  "Loyal Customer",
  "At Risk",
  "Lost / Churned",
];

function badgeStyle(tier: RfmTier): string {
  switch (tier) {
    case "VIP Champion":
      return "border-emerald-500/40 bg-emerald-500/15 text-emerald-300";
    case "Loyal Customer":
      return "border-sky-500/40 bg-sky-500/15 text-sky-300";
    case "At Risk":
      return "border-amber-500/40 bg-amber-500/15 text-amber-300";
    case "Lost / Churned":
      return "border-rose-500/40 bg-rose-500/15 text-rose-300";
  }
}

export default function CustomersRfmPage() {
  const [customers, setCustomers] = useState<SegmentedCustomer[]>([]);
  const [currency, setCurrency] = useState("USD");
  const [selectedTier, setSelectedTier] = useState<"All" | RfmTier>("All");
  const [restrictedNotice, setRestrictedNotice] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadCustomersRfm() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/customers", { cache: "no-store" });
      const data = await res.json();

      if (!res.ok || !data?.success) {
        setError(data?.error || "Failed to load customer RFM data.");
        return;
      }

      setCustomers(Array.isArray(data.customers) ? data.customers : []);
      setCurrency(data.currency || "USD");
      setRestrictedNotice(Boolean(data.restrictedNotice));
      setUpdatedAt(
        data.updatedAt ? new Date(data.updatedAt).toLocaleTimeString() : null
      );
    } catch {
      setError("Network error while fetching live customer segments.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadCustomersRfm();
  }, []);

  const filteredCustomers = useMemo(() => {
    if (selectedTier === "All") return customers;
    return customers.filter((c) => c.tier === selectedTier);
  }, [customers, selectedTier]);

  return (
    <main className="min-h-screen bg-[#070b0a] text-zinc-100">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-6">
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/[0.08] bg-[#0c1210] p-5">
          <div>
            <span className="inline-block rounded-full border border-sky-500/30 bg-sky-500/10 px-2.5 py-0.5 text-[11px] font-medium text-sky-300">
              Live RFM Segmentation
            </span>
            <h1 className="mt-1.5 text-xl font-bold text-white sm:text-2xl">
              Customer Segmentation Engine
            </h1>
            <p className="mt-1 text-xs text-zinc-400 sm:text-sm">
              Segmenting live Shopify shoppers by Recency, Frequency, and
              Monetary value
              {updatedAt ? ` • Synced at ${updatedAt}` : ""}.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {TIER_FILTERS.map((tier) => {
              const active = selectedTier === tier;
              return (
                <button
                  key={tier}
                  type="button"
                  onClick={() => setSelectedTier(tier)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    active
                      ? "bg-sky-500 text-zinc-950"
                      : "border border-white/[0.1] bg-[#111916] text-zinc-300 hover:bg-white/[0.06]"
                  }`}
                >
                  {tier}
                </button>
              );
            })}

            <button
              type="button"
              disabled={loading}
              onClick={() => void loadCustomersRfm()}
              className="rounded-xl bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50 cursor-pointer"
            >
              {loading ? "Syncing..." : "Refresh"}
            </button>
          </div>
        </section>

        {error && (
          <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-xs text-red-200">
            {error}
          </div>
        )}

        {restrictedNotice && (
          <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
            Shopify Protected Customer Data access is restricted for
            `/customers.json` and `/orders.json` on this dev app. Enable
            Protected Customer Data in Shopify Partners to populate customer
            records automatically.
          </div>
        )}

        <section className="overflow-x-auto rounded-2xl border border-white/[0.08] bg-[#0c1210]">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="border-b border-white/[0.08] text-[11px] uppercase tracking-wider text-zinc-400">
              <tr>
                <th className="px-4 py-3.5">Customer</th>
                <th className="px-4 py-3.5">Orders</th>
                <th className="px-4 py-3.5">Total Spent</th>
                <th className="px-4 py-3.5">Recency</th>
                <th className="px-4 py-3.5">Segment Tier</th>
                <th className="px-4 py-3.5">Retention Strategy</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-zinc-400">
                    Computing live RFM segments from Shopify...
                  </td>
                </tr>
              ) : filteredCustomers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-zinc-400">
                    No customers match the selected RFM tier yet.
                  </td>
                </tr>
              ) : (
                filteredCustomers.map((c) => (
                  <tr key={c.id} className="hover:bg-white/[0.02]">
                    <td className="px-4 py-3.5">
                      <div className="font-semibold text-white">{c.name}</div>
                      <div className="text-xs text-zinc-400">{c.email}</div>
                    </td>
                    <td className="px-4 py-3.5 font-medium text-zinc-200">
                      {c.ordersCount}{" "}
                      {c.ordersCount === 1 ? "order" : "orders"}
                    </td>
                    <td className="px-4 py-3.5 font-bold text-emerald-400">
                      {currency} {c.totalSpent.toFixed(2)}
                    </td>
                    <td className="px-4 py-3.5 text-zinc-300">
                      {c.recencyLabel}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-medium ${badgeStyle(
                          c.tier
                        )}`}
                      >
                        {c.tier}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-zinc-300">
                      {c.retentionStrategy}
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