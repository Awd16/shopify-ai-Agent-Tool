"use client";

import React, { useEffect, useState } from "react";

interface StoreProductOption {
  id: string;
  title: string;
  productType: string;
}

interface ReviewAnalysisResult {
  productId: string;
  productTitle: string;
  sentimentLabel: "Positive" | "Mixed / Neutral" | "Negative";
  satisfactionScore: number;
  positiveHighlights: string[];
  painPoints: string[];
  recommendation: string;
  source: "gemini" | "heuristic";
}

export default function ReviewsAiPage() {
  const [products, setProducts] = useState<StoreProductOption[]>([]);
  const [selectedProductId, setSelectedProductId] = useState("");
  const [reviewText, setReviewText] = useState("");
  const [analysis, setAnalysis] = useState<ReviewAnalysisResult | null>(null);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchProducts() {
      setLoadingProducts(true);
      try {
        const res = await fetch("/api/reviews", { cache: "no-store" });
        const data = await res.json();
        if (res.ok && data?.success && Array.isArray(data.products)) {
          setProducts(data.products);
          if (data.products.length > 0) {
            setSelectedProductId(data.products[0].id);
          }
        } else {
          setError(data?.error || "Could not load live Shopify products.");
        }
      } catch {
        setError("Network error while loading live Shopify products.");
      } finally {
        setLoadingProducts(false);
      }
    }
    void fetchProducts();
  }, []);

  async function handleAnalyze(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = reviewText.trim();
    if (!trimmed || analyzing) return;

    setAnalyzing(true);
    setError(null);

    const selectedProduct = products.find((p) => p.id === selectedProductId);

    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: selectedProduct?.id || selectedProductId,
          productTitle: selectedProduct?.title || "Store Product",
          reviewText: trimmed,
        }),
      });
      const data = await res.json();

      if (!res.ok || !data?.success || !data?.analysis) {
        setError(data?.error || "Failed to analyze review.");
        return;
      }

      setAnalysis(data.analysis);
    } catch {
      setError("Network error while running sentiment analysis.");
    } finally {
      setAnalyzing(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#070b0a] text-zinc-100">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-6">
        <section className="rounded-2xl border border-white/[0.08] bg-[#0c1210] p-5">
          <span className="inline-block rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
            Live Catalog & Sentiment Engine
          </span>
          <h1 className="mt-1.5 text-xl font-bold text-white sm:text-2xl">
            Customer Review & Sentiment Analysis
          </h1>
          <p className="mt-1 text-xs text-zinc-400 sm:text-sm">
            Select any live product from your Shopify store and enter customer
            feedback to generate real-time satisfaction scores and seller
            recommendations.
          </p>
        </section>

        {error && (
          <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-xs text-red-200">
            {error}
          </div>
        )}

        <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <form
            onSubmit={handleAnalyze}
            className="rounded-2xl border border-white/[0.08] bg-[#0c1210] p-5 space-y-4"
          >
            <h2 className="text-sm font-bold uppercase tracking-wider text-zinc-300">
              1. Review Input & Target Product
            </h2>

            <div className="space-y-1.5">
              <label
                htmlFor="product-select"
                className="block text-xs font-medium text-zinc-400"
              >
                Select Live Store Product
              </label>
              <select
                id="product-select"
                disabled={loadingProducts || products.length === 0}
                value={selectedProductId}
                onChange={(e) => setSelectedProductId(e.target.value)}
                className="w-full rounded-xl border border-white/[0.1] bg-[#070b0a] px-3.5 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
              >
                {loadingProducts ? (
                  <option value="">Loading live products...</option>
                ) : products.length === 0 ? (
                  <option value="">No products found in store</option>
                ) : (
                  products.map((prod) => (
                    <option key={prod.id} value={prod.id}>
                      {prod.title}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="review-input"
                className="block text-xs font-medium text-zinc-400"
              >
                Customer Review / Feedback Text
              </label>
              <textarea
                id="review-input"
                rows={5}
                value={reviewText}
                onChange={(e) => setReviewText(e.target.value)}
                placeholder="Paste or type a customer review to analyze sentiment, highlights, and pain points..."
                className="w-full rounded-xl border border-white/[0.1] bg-[#070b0a] p-3.5 text-sm text-white placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={analyzing || !reviewText.trim()}
              className="w-full rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50 cursor-pointer"
            >
              {analyzing ? "Analyzing Review..." : "Run Live Sentiment Analysis"}
            </button>
          </form>

          <div className="rounded-2xl border border-white/[0.08] bg-[#0c1210] p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold uppercase tracking-wider text-zinc-300">
                Live Analysis Output
              </h2>
              {analysis && (
                <span className="rounded-full bg-white/[0.06] px-2.5 py-0.5 text-[11px] text-zinc-300">
                  Engine: {analysis.source}
                </span>
              )}
            </div>

            {!analysis ? (
              <p className="text-xs text-zinc-400">
                Select a product from your store, enter a customer review on the
                left, and run analysis to see results here.
              </p>
            ) : (
              <div className="space-y-4 text-xs sm:text-sm">
                <div className="rounded-xl border border-white/[0.08] bg-[#111916] p-4">
                  <div className="text-xs text-zinc-400">
                    {analysis.productTitle}
                  </div>
                  <div className="mt-1 text-xl font-bold text-emerald-400">
                    {analysis.sentimentLabel} ({analysis.satisfactionScore}%
                    Satisfaction)
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-white/[0.08] bg-[#111916] p-3.5 space-y-1.5">
                    <div className="text-xs font-semibold text-emerald-300">
                      Positive Highlights
                    </div>
                    <ul className="space-y-1 text-xs text-zinc-300">
                      {analysis.positiveHighlights.map((h, i) => (
                        <li key={i}>• {h}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-xl border border-white/[0.08] bg-[#111916] p-3.5 space-y-1.5">
                    <div className="text-xs font-semibold text-amber-300">
                      Critical Pain Points
                    </div>
                    {analysis.painPoints.length === 0 ? (
                      <div className="text-xs text-zinc-400">
                        No major pain points detected.
                      </div>
                    ) : (
                      <ul className="space-y-1 text-xs text-zinc-300">
                        {analysis.painPoints.map((p, i) => (
                          <li key={i}>• {p}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>

                <div className="rounded-xl border border-white/[0.08] bg-[#111916] p-3.5 space-y-1">
                  <div className="text-xs font-semibold text-sky-300">
                    Seller Recommendation
                  </div>
                  <p className="text-xs text-zinc-300">
                    {analysis.recommendation}
                  </p>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}