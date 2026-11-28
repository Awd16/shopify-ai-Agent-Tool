"use client";

import { useState } from "react";

type PlanId = "starter" | "professional" | "enterprise";

interface PlanItem {
  id: PlanId;
  name: string;
  price: string;
  description: string;
  features: string[];
  badge?: string;
  highlighted?: boolean;
}

const PLANS: PlanItem[] = [
  {
    id: "starter",
    name: "Starter",
    price: "$19",
    description: "For new stores wanting automated AI descriptions.",
    features: [
      "50 AI Descriptions / mo",
      "Basic Store Assistant",
      "Email Support",
    ],
  },
  {
    id: "professional",
    name: "Professional",
    price: "$49",
    description: "For growing stores with high traffic and sales.",
    features: [
      "Unlimited AI Descriptions",
      "Full Store & Product Assistant",
      "Real-Time Catalog Sync",
      "Priority Support",
    ],
    badge: "MOST POPULAR",
    highlighted: true,
  },
  {
    id: "enterprise",
    name: "Enterprise",
    price: "$99",
    description: "For high-volume merchants with multi-store setups.",
    features: [
      "Multi-Store Management",
      "Custom Workflow Automation",
      "Dedicated SLA & 24/7 Support",
    ],
  },
];

export default function PricingPage() {
  const [selectedPlan, setSelectedPlan] = useState<PlanId>("professional");
  const [submittingPlan, setSubmittingPlan] = useState<PlanId | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);

  async function handleSelectPlan(plan: PlanItem) {
    setSelectedPlan(plan.id);
    setSubmittingPlan(plan.id);
    setIsError(false);
    setStatusMessage(
      `Starting Shopify billing for ${plan.name} (${plan.price}/mo)...`
    );

    try {
      const res = await fetch("/api/billing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan: plan.id }),
      });

      const data = await res.json();

      if (data.success && data.confirmationUrl) {
        window.location.href = data.confirmationUrl;
        return;
      }

      setIsError(true);
      setStatusMessage(
        data.error || "Could not start Shopify billing confirmation."
      );
    } catch (err: unknown) {
      setIsError(true);
      setStatusMessage(
        err instanceof Error ? err.message : "Failed to reach /api/billing"
      );
    } finally {
      setSubmittingPlan(null);
    }
  }

  return (
    <section className="min-h-[calc(100vh-110px)] bg-[#070b0a] text-zinc-100 px-4 py-12">
      <div className="max-w-5xl mx-auto space-y-8">
        <div className="text-center space-y-2">
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-white">
            Merchant Subscription Plans
          </h1>
          <p className="text-sm sm:text-base text-zinc-400">
            Choose a plan to empower your Shopify store with autonomous
            intelligence
          </p>
        </div>

        {statusMessage && (
          <div
            className={`rounded-xl border px-4 py-3 text-sm text-center ${
              isError
                ? "border-rose-500/40 bg-rose-950/30 text-rose-200"
                : "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
            }`}
          >
            {statusMessage}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
          {PLANS.map((plan) => {
            const isSelected = selectedPlan === plan.id;
            const isBusy = submittingPlan === plan.id;

            return (
              <div
                key={plan.id}
                className={`rounded-2xl border p-6 flex flex-col justify-between transition ${
                  plan.highlighted || isSelected
                    ? "border-emerald-500/70 bg-[#0d1613] shadow-lg shadow-emerald-950/40"
                    : "border-zinc-800 bg-[#0c1210]"
                }`}
              >
                <div className="space-y-4">
                  <div className="min-h-[22px]">
                    {plan.badge && (
                      <span className="inline-block text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded bg-emerald-400 text-zinc-950">
                        {plan.badge}
                      </span>
                    )}
                  </div>

                  <div>
                    <h2 className="text-xl font-semibold text-white">
                      {plan.name}
                    </h2>
                    <div className="mt-2 flex items-baseline gap-1">
                      <span className="text-4xl font-bold text-white">
                        {plan.price}
                      </span>
                      <span className="text-sm text-zinc-400">/mo</span>
                    </div>
                    <p className="text-xs text-zinc-400 mt-2 leading-relaxed">
                      {plan.description}
                    </p>
                  </div>

                  <ul className="space-y-2 pt-2 border-t border-zinc-800/80 text-sm text-zinc-200">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-center gap-2">
                        <span className="text-emerald-400 font-bold">✓</span>
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  disabled={submittingPlan !== null}
                  onClick={() => handleSelectPlan(plan)}
                  className={`mt-8 w-full py-2.5 px-4 rounded-xl text-sm font-semibold transition cursor-pointer disabled:opacity-50 ${
                    plan.highlighted
                      ? "bg-emerald-500 hover:bg-emerald-400 text-zinc-950"
                      : "bg-zinc-800 hover:bg-zinc-700 text-white"
                  }`}
                >
                  {isBusy
                    ? "Redirecting..."
                    : isSelected
                    ? "Select Plan"
                    : "Select Plan"}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}