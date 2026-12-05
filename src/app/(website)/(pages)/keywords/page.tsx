"use client";

import React, { useState } from "react";

interface KeywordSuggestion {
  keyword: string;
  tag: string;
  words: number;
  trendScore: number;
  competition: "Low" | "Medium" | "High";
  intent: "Buyer" | "Gift / Occasion" | "Style / Niche" | "Broad";
}

interface DiscoveredProduct {
  id: string | number;
  title: string;
  price: string;
  image: string;
  productType: string;
  tags: string[];
  descriptionHtml: string;
  storeDomain: string;
  storeName: string;
  productUrl: string;
}

interface TopSellerStore {
  storeDomain: string;
  storeName: string;
  storeUrl: string;
  rank: number;
  matchedProductsCount: number;
  bestSellingProducts: DiscoveredProduct[];
}

export default function KeywordsPage() {
  const [seed, setSeed] = useState("");
  const [storeDomain, setStoreDomain] = useState("");
  const [keywords, setKeywords] = useState<KeywordSuggestion[]>([]);
  const [tags, setTags] = useState<string[]>([]);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [topSellers, setTopSellers] = useState<TopSellerStore[]>([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [importingId, setImportingId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    const q = seed.trim();
    if (!q || loading) return;

    setLoading(true);
    setError(null);
    setStatusMessage(null);
    setHasSearched(true);

    try {
      const res = await fetch("/api/keywords", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "search",
          seed: q,
          storeDomain: storeDomain.trim(),
        }),
        cache: "no-store",
      });

      const data = await res.json();
      if (!res.ok || !data?.success) {
        setError(data?.error || "Failed to fetch keywords and Shopify stores.");
        return;
      }

      const nextKeywords: KeywordSuggestion[] = Array.isArray(data.keywords)
        ? data.keywords
        : [];
      const nextTags: string[] = Array.isArray(data.tags) ? data.tags : [];
      const nextStores: TopSellerStore[] = Array.isArray(data.topSellers)
        ? data.topSellers
        : [];

      setKeywords(nextKeywords);
      setTags(nextTags);
      setSelectedTags(nextTags.slice(0, 8));
      setTopSellers(nextStores);
    } catch {
      setError("Network error while searching keywords and Shopify stores.");
    } finally {
      setLoading(false);
    }
  }

  function toggleTag(tag: string) {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  }

  async function handleCopyTags() {
    if (selectedTags.length === 0) return;
    await navigator.clipboard.writeText(selectedTags.join(", "));
    setStatusMessage(`Copied ${selectedTags.length} tag(s) to clipboard.`);
  }

  async function handleImportProduct(product: DiscoveredProduct) {
    const key = `${product.storeDomain}-${String(product.id)}`;
    setImportingId(key);
    setError(null);
    setStatusMessage(null);

    try {
      const mergedTags = Array.from(
        new Set([...selectedTags, ...product.tags])
      );

      const res = await fetch("/api/keywords", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "import_product",
          title: product.title,
          price: product.price,
          productType: product.productType,
          descriptionHtml: product.descriptionHtml,
          image: product.image,
          tags: mergedTags,
          status: "draft",
        }),
        cache: "no-store",
      });

      const data = await res.json();
      if (!res.ok || !data?.success) {
        setError(
          typeof data?.error === "string"
            ? data.error
            : "Failed to import product into your Shopify store."
        );
        return;
      }

      setStatusMessage(
        `Imported "${product.title}" into your Shopify store as a draft.`
      );
    } catch {
      setError("Network error while importing product to Shopify.");
    } finally {
      setImportingId(null);
    }
  }

  return (
    <main className="min-h-screen bg-[#070b0a] text-zinc-100">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-6">
        <section className="rounded-2xl border border-white/[0.08] bg-[#0c1210] p-5 space-y-4">
          <div>
            <span className="inline-block rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
              Keyword Research & Shopify Store Discovery
            </span>
            <h1 className="mt-1.5 text-xl font-bold text-white sm:text-2xl">
              Keywords & Top Seller Stores
            </h1>
            <p className="mt-1 text-xs text-zinc-400 sm:text-sm">
              Discover high-intent search keywords, copy SEO tags, and browse
              products from Shopify stores.
            </p>
          </div>

          <form
            onSubmit={handleSearch}
            className="grid grid-cols-1 gap-3 sm:grid-cols-3"
          >
            <input
              type="text"
              value={seed}
              onChange={(e) => setSeed(e.target.value)}
              placeholder="Enter keyword (e.g., headphones, hoodies)"
              className="rounded-xl border border-white/[0.1] bg-[#070b0a] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
            />
            <input
              type="text"
              value={storeDomain}
              onChange={(e) => setStoreDomain(e.target.value)}
              placeholder="Optional Shopify store (e.g., store.myshopify.com)"
              className="rounded-xl border border-white/[0.1] bg-[#070b0a] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading || !seed.trim()}
              className="rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50 cursor-pointer"
            >
              {loading ? "Searching..." : "Search Keywords & Shops"}
            </button>
          </form>
        </section>

        {error && (
          <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-xs text-red-200">
            {error}
          </div>
        )}

        {statusMessage && (
          <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200">
            {statusMessage}
          </div>
        )}

        {tags.length > 0 && (
          <section className="rounded-2xl border border-white/[0.08] bg-[#0c1210] p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-white">
                Keyword Tags to Attach on Import ({selectedTags.length} selected)
              </h2>
              <button
                type="button"
                onClick={() => void handleCopyTags()}
                className="rounded-xl border border-white/[0.12] bg-[#111916] px-3 py-1.5 text-xs font-semibold text-zinc-200 hover:bg-white/[0.06] cursor-pointer"
              >
                Copy Selected Tags
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              {tags.map((tag) => {
                const active = selectedTags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleTag(tag)}
                    className={`rounded-full px-3 py-1 text-xs font-medium transition cursor-pointer ${
                      active
                        ? "bg-emerald-500 text-zinc-950"
                        : "border border-white/[0.1] bg-[#111916] text-zinc-300 hover:bg-white/[0.06]"
                    }`}
                  >
                    {active ? `✓ ${tag}` : `+ ${tag}`}
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {keywords.length > 0 && (
          <section className="rounded-2xl border border-white/[0.08] bg-[#0c1210] p-5 space-y-3">
            <h2 className="text-sm font-bold text-white">
              Related High-Intent Keywords ({keywords.length})
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {keywords.map((kw) => (
                <div
                  key={kw.keyword}
                  className="rounded-xl border border-white/[0.08] bg-[#111916] p-3.5 space-y-1"
                >
                  <div className="font-semibold text-white text-sm">
                    {kw.keyword}
                  </div>
                  <div className="text-xs text-zinc-400">
                    Trend: {kw.trendScore}/100 • {kw.intent} • {kw.competition}{" "}
                    comp.
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {hasSearched && (
          <section className="rounded-2xl border border-white/[0.08] bg-[#0c1210] p-5 space-y-4">
            <h2 className="text-base font-bold text-white">
              Shopify Stores Found ({topSellers.length})
            </h2>

            {loading ? (
              <p className="text-xs text-zinc-400">
                Checking Shopify stores for products...
              </p>
            ) : topSellers.length === 0 ? (
              <p className="text-xs text-zinc-400">
                No Shopify stores returned public product feeds for this query.
                Try entering a specific store domain in the second input field
                or add `SERPAPI_KEY` for `site:myshopify.com` search.
              </p>
            ) : (
              <div className="space-y-4">
                {topSellers.map((store) => (
                  <div
                    key={store.storeDomain}
                    className="rounded-xl border border-white/[0.08] bg-[#111916] p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="text-xs font-semibold text-emerald-400">
                          #{store.rank}
                        </span>{" "}
                        <a
                          href={store.storeUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-sm font-bold text-white hover:underline"
                        >
                          {store.storeName} ({store.storeDomain})
                        </a>
                      </div>
                      <span className="text-xs text-zinc-400">
                        {store.matchedProductsCount} keyword match(es)
                      </span>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {store.bestSellingProducts.map((prod) => {
                        const rowKey = `${store.storeDomain}-${String(
                          prod.id
                        )}`;
                        return (
                          <div
                            key={rowKey}
                            className="flex items-center justify-between gap-3 rounded-lg border border-white/[0.06] bg-[#0c1210] p-3"
                          >
                            <div className="min-w-0">
                              <div className="truncate text-xs font-semibold text-white">
                                {prod.title}
                              </div>
                              <div className="text-xs text-emerald-400">
                                ${prod.price}
                              </div>
                            </div>

                            <button
                              type="button"
                              disabled={importingId === rowKey}
                              onClick={() => void handleImportProduct(prod)}
                              className="shrink-0 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50 cursor-pointer"
                            >
                              {importingId === rowKey
                                ? "Adding..."
                                : "Add Draft"}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </div>
    </main>
  );
}