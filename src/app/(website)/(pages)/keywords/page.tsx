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
  const [customStore, setCustomStore] = useState("");
  const [keywords, setKeywords] = useState<KeywordSuggestion[]>([]);
  const [tags, setTags] = useState<string[]>([]);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [topSellers, setTopSellers] = useState<TopSellerStore[]>([]);

  const [loading, setLoading] = useState(false);
  const [importingId, setImportingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    const query = seed.trim();
    if (!query || loading) return;

    setLoading(true);
    setError(null);
    setStatusBanner(null);

    try {
      const res = await fetch("/api/keywords", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "search",
          seed: query,
          storeDomain: customStore.trim() || undefined,
        }),
      });
      const data = await res.json();

      if (!res.ok || !data?.success) {
        setError(data?.error || "Search failed.");
        return;
      }

      const nextKeywords = Array.isArray(data.keywords) ? data.keywords : [];
      const nextTags = Array.isArray(data.tags) ? data.tags : [];
      setKeywords(nextKeywords);
      setTags(nextTags);
      setSelectedTags(nextTags.slice(0, 8));
      setTopSellers(Array.isArray(data.topSellers) ? data.topSellers : []);
    } catch {
      setError("Network error while searching keywords and top seller stores.");
    } finally {
      setLoading(false);
    }
  }

  function toggleTag(tag: string) {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  }

  async function handleImportProduct(
    product: DiscoveredProduct,
    status: "draft" | "active"
  ) {
    const key = `${product.storeDomain}-${product.id}-${status}`;
    setImportingId(key);
    setError(null);
    setStatusBanner(null);

    const combinedTags = Array.from(
      new Set([...selectedTags, ...product.tags])
    ).slice(0, 20);

    try {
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
          tags: combinedTags,
          status,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data?.success) {
        setError(data?.error || "Could not import product to your store.");
        return;
      }

      setStatusBanner(
        `Added "${data.product?.title || product.title}" to your Shopify store (${status.toUpperCase()}) with ${combinedTags.length} keyword tags!`
      );
    } catch {
      setError("Network error while adding product to your Shopify store.");
    } finally {
      setImportingId(null);
    }
  }

  return (
    <main className="min-h-screen bg-[#070b0a] text-zinc-100">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-6">
        <section className="rounded-2xl border border-white/[0.08] bg-[#0c1210] p-5 space-y-4">
          <div>
            <h1 className="text-xl font-bold text-white sm:text-2xl">
              Product Keywords & Top Seller Finder
            </h1>
            <p className="mt-1 text-xs text-zinc-400 sm:text-sm">
              Type a product keyword to get trending tags, discover top-selling
              Shopify shops for that product, and import items directly into your
              store.
            </p>
          </div>

          <form
            onSubmit={handleSearch}
            className="grid grid-cols-1 gap-2.5 sm:grid-cols-12"
          >
            <input
              type="text"
              value={seed}
              onChange={(e) => setSeed(e.target.value)}
              placeholder="Product keyword (e.g. running shoes, hoodie, headphones)..."
              className="sm:col-span-6 rounded-xl border border-white/[0.08] bg-[#070b0a] px-4 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
            />
            <input
              type="text"
              value={customStore}
              onChange={(e) => setCustomStore(e.target.value)}
              placeholder="Optional Shopify store URL (e.g. allbirds.com)"
              className="sm:col-span-4 rounded-xl border border-white/[0.08] bg-[#070b0a] px-4 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading}
              className="sm:col-span-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50 cursor-pointer"
            >
              {loading ? "Searching..." : "Search"}
            </button>
          </form>

          {error && (
            <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-xs text-red-200">
              {error}
            </div>
          )}

          {statusBanner && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200 sm:text-sm">
              <span>{statusBanner}</span>
              <button
                type="button"
                onClick={() => setStatusBanner(null)}
                className="text-emerald-300 hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>
          )}
        </section>

        {tags.length > 0 && (
          <section className="rounded-2xl border border-white/[0.08] bg-[#0c1210] p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-white">
                  Keyword Tags to Attach on Import ({selectedTags.length}{" "}
                  selected)
                </h2>
                <p className="text-xs text-zinc-400">
                  Click tags to select or unselect them before adding a product
                  to your store.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (typeof navigator !== "undefined" && navigator.clipboard) {
                    void navigator.clipboard.writeText(selectedTags.join(", "));
                  }
                  setStatusBanner("Copied selected tags to clipboard.");
                }}
                className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20 cursor-pointer"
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
                    className={`rounded-xl px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                      active
                        ? "bg-emerald-500 text-zinc-950 font-semibold"
                        : "border border-white/[0.1] bg-[#111916] text-zinc-300 hover:border-emerald-500/40"
                    }`}
                  >
                    {active ? "✓ " : "+ "}
                    {tag}
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {topSellers.length > 0 && (
          <section className="space-y-4">
            <h2 className="text-base font-bold text-white sm:text-lg">
              Top Seller Shops & Products for &ldquo;{seed}&rdquo;
            </h2>

            <div className="space-y-4">
              {topSellers.map((shop) => (
                <div
                  key={shop.storeDomain}
                  className="rounded-2xl border border-white/[0.08] bg-[#0c1210] p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-bold text-emerald-300">
                          #{shop.rank} Top Shop
                        </span>
                        <h3 className="text-base font-bold text-white">
                          {shop.storeName}
                        </h3>
                      </div>
                      <p className="mt-0.5 text-xs text-zinc-400">
                        {shop.storeDomain} •{" "}
                        {shop.matchedProductsCount > 0
                          ? `${shop.matchedProductsCount} matching best-seller(s)`
                          : "Top store best-sellers"}
                      </p>
                    </div>
                    <a
                      href={shop.storeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-xl border border-white/[0.1] bg-[#111916] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-emerald-500/40 hover:text-white"
                    >
                      Visit Store ↗
                    </a>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {shop.bestSellingProducts.map((prod) => {
                      const draftKey = `${prod.storeDomain}-${prod.id}-draft`;
                      const activeKey = `${prod.storeDomain}-${prod.id}-active`;
                      return (
                        <div
                          key={`${prod.storeDomain}-${prod.id}`}
                          className="flex flex-col justify-between rounded-xl border border-white/[0.08] bg-[#111916] p-3.5 space-y-3 text-xs"
                        >
                          <div className="space-y-2">
                            {prod.image && (
                              <img
                                src={prod.image}
                                alt={prod.title}
                                className="h-36 w-full rounded-lg object-cover bg-[#070b0a]"
                              />
                            )}
                            <div className="font-semibold text-white line-clamp-2">
                              {prod.title}
                            </div>
                            <div className="flex items-center justify-between text-zinc-400">
                              <span className="font-bold text-emerald-400">
                                ${prod.price}
                              </span>
                              {prod.productType && (
                                <span className="truncate max-w-[120px]">
                                  {prod.productType}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="space-y-1.5 pt-1">
                            <button
                              type="button"
                              disabled={importingId !== null}
                              onClick={() =>
                                void handleImportProduct(prod, "draft")
                              }
                              className="w-full rounded-lg bg-emerald-500 px-3 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50 cursor-pointer"
                            >
                              {importingId === draftKey
                                ? "Adding..."
                                : "+ Add to My Store (Draft)"}
                            </button>
                            <button
                              type="button"
                              disabled={importingId !== null}
                              onClick={() =>
                                void handleImportProduct(prod, "active")
                              }
                              className="w-full rounded-lg border border-white/[0.12] bg-[#070b0a] px-3 py-1.5 text-[11px] font-medium text-zinc-200 transition hover:border-emerald-500/40 hover:text-white disabled:opacity-50 cursor-pointer"
                            >
                              {importingId === activeKey
                                ? "Publishing..."
                                : "Add & Publish Active"}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {keywords.length > 0 && (
          <section className="rounded-2xl border border-white/[0.08] bg-[#0c1210] p-5 space-y-3">
            <h2 className="text-base font-bold text-white">
              Related High-Intent Keywords ({keywords.length})
            </h2>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {keywords.map((item) => (
                <div
                  key={item.keyword}
                  className="rounded-xl border border-white/[0.08] bg-[#111916] p-3.5 text-xs space-y-1"
                >
                  <div className="font-semibold text-white">{item.keyword}</div>
                  <div className="flex flex-wrap gap-2 text-[11px] text-zinc-400">
                    <span>Trend: {item.trendScore}/100</span>
                    <span>•</span>
                    <span>{item.intent}</span>
                    <span>•</span>
                    <span>{item.competition} comp.</span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}