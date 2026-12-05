"use client";

import React, { useEffect, useState } from "react";

interface AdvisorActionItem {
  id: string;
  priority: "PO — Critical" | "Growth — High" | "Catalog — Medium";
  title: string;
  impactLabel: string;
  detail: string;
}

interface AdvisorReport {
  healthScore: number;
  gradeLabel: string;
  executiveSummary: string;
  actions: AdvisorActionItem[];
  source: "gemini" | "live-metrics";
  generatedAt: string;
}

function priorityStyle(priority: AdvisorActionItem["priority"]): string {
  switch (priority) {
    case "PO — Critical":
      return "border-rose-500/40 bg-rose-500/15 text-rose-300";
    case "Growth — High":
      return "border-emerald-500/40 bg-emerald-500/15 text-emerald-300";
    case "Catalog — Medium":
      return "border-sky-500/40 bg-sky-500/15 text-sky-300";
  }
}

export default function AdvisorPage() {
  const [report, setReport] = useState<AdvisorReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadAdvisorReport() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/advisor", { cache: "no-store" });
      const data = await res.json();

      if (!res.ok || !data?.success || !data?.report) {
        setError(data?.error || "Failed to generate live advisor report.");
        return;
      }

      setReport(data.report);
    } catch {
      setError("Network error while synthesizing live store advisor data.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadAdvisorReport();
  }, []);

  return (
    <main className="min-h-screen bg-[#070b0a] text-zinc-100">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-6">
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/[0.08] bg-[#0c1210] p-5">
          <div>
            <span className="inline-block rounded-full border border-purple-500/30 bg-purple-500/10 px-2.5 py-0.5 text-[11px] font-medium text-purple-300">
              Live Store Synthesis{report ? ` • ${report.source}` : ""}
            </span>
            <h1 className="mt-1.5 text-xl font-bold text-white sm:text-2xl">
              Autonomous AI Store Advisor
            </h1>
            <p className="mt-1 text-xs text-zinc-400 sm:text-sm">
              Consolidating live Shopify catalog inventory, order volume, and
              store health into actionable recommendations.
            </p>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => void loadAdvisorReport()}
            className="rounded-xl bg-purple-500 px-4 py-2 text-xs font-semibold text-white transition hover:bg-purple-400 disabled:opacity-50 cursor-pointer"
          >
            {loading ? "Synthesizing..." : "Re-Synthesize Advisor Data"}
          </button>
        </section>

        {error && (
          <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-xs text-red-200">
            {error}
          </div>
        )}

        <section className="rounded-2xl border border-white/[0.08] bg-[#0c1210] p-5">
          <div className="flex flex-wrap items-center justify-between gap-6">
            <div className="max-w-3xl space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-purple-300">
                Overall Store Health Index
              </div>
              <h2 className="text-lg font-bold text-white">
                Executive Synthesis Report
              </h2>
              <p className="text-xs leading-relaxed text-zinc-300 sm:text-sm">
                {loading
                  ? "Analyzing live Shopify store data..."
                  : report?.executiveSummary ||
                    "No executive summary available yet."}
              </p>
            </div>

            <div className="rounded-2xl border border-purple-500/30 bg-[#111916] px-6 py-4 text-center">
              <div className="text-[11px] uppercase tracking-wider text-zinc-400">
                Health Rating
              </div>
              <div className="mt-1 text-3xl font-extrabold text-emerald-400">
                {loading ? "..." : `${report?.healthScore ?? 0}/100`}
              </div>
              <div className="mt-1 text-xs font-medium text-zinc-300">
                {report?.gradeLabel || ""}
              </div>
            </div>
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="text-base font-bold text-white">
            Recommended Action Items
          </h2>

          {loading ? (
            <div className="rounded-2xl border border-white/[0.08] bg-[#0c1210] p-5 text-xs text-zinc-400">
              Generating recommendations from live store metrics...
            </div>
          ) : !report || report.actions.length === 0 ? (
            <div className="rounded-2xl border border-white/[0.08] bg-[#0c1210] p-5 text-xs text-zinc-400">
              No action items generated yet.
            </div>
          ) : (
            <div className="space-y-3">
              {report.actions.map((item) => (
                <div
                  key={item.id}
                  className="rounded-2xl border border-white/[0.08] bg-[#0c1210] p-5 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${priorityStyle(
                        item.priority
                      )}`}
                    >
                      {item.priority}
                    </span>
                    <span className="rounded-full bg-emerald-500/10 px-3 py-0.5 text-xs font-semibold text-emerald-300">
                      {item.impactLabel}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-white">
                    {item.title}
                  </h3>
                  <p className="text-xs text-zinc-300 sm:text-sm">{item.detail}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}