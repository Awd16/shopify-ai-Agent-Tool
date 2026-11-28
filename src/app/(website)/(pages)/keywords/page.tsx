"use client";

import { useState } from "react";

interface KeywordMetric {
  keyword: string;
  tag: string;
  words: number;
  demandScore: number;
  competition: "Low" | "Medium" | "High";
  intent: "Buyer" | "Gift / Occasion" | "Style / Niche" | "Broad";
  inYourStore: boolean;
}

export default function KeywordResearchOnlyPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<KeywordMetric[]>([]);
  const [filterCompetition, setFilterCompetition] = useState<"ALL" | "Low" | "Medium" | "High">("ALL");
  const [pickedKeywords, setPickedKeywords] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [copiedLabel, setCopiedLabel] = useState("");

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!searchQuery.trim() || searching) return;

    setSearching(true);
    setError("");
    try {
      const res = await fetch("/api/keywords", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ seed: searchQuery.trim() }),
      });
      const data = await res.json();
      if (!data.success) {
        setError(data.error || "Failed to fetch keywords");
      } else {
        setResults(data.results || []);
        setPickedKeywords([]);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Network error");
    } finally {
      setSearching(false);
    }
  }

  function toggleKeyword(kw: string) {
    setPickedKeywords((prev) =>
      prev.includes(kw) ? prev.filter((item) => item !== kw) : [...prev, kw]
    );
  }

  function copyValue(value: string, label: string) {
    navigator.clipboard?.writeText(value);
    setCopiedLabel(label);
    setTimeout(() => setCopiedLabel(""), 2000);
  }

  const filteredResults =
    filterCompetition === "ALL"
      ? results
      : results.filter((r) => r.competition === filterCompetition);

  return (
    <div className="min-h-[calc(100vh-110px)] bg-[#070b0a] text-zinc-100 px-4 py-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <span className="inline-block text-xs font-medium text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-full mb-2">
              Keyword Research
            </span>
            <h1 className="text-2xl font-semibold tracking-tight text-white">
              Etsy-Style Keyword Explorer
            </h1>
            <p className="text-sm text-zinc-400 mt-1">
              Search product ideas to discover buyer keywords, competition levels, and store matches.
            </p>
          </div>

          {copiedLabel && (
            <span className="text-xs font-medium text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-3 py-1.5 rounded-full self-start sm:self-auto">
              Copied: {copiedLabel}
            </span>
          )}
        </div>

        {/* Search Form */}
        <form
          onSubmit={handleSearch}
          className="flex flex-col sm:flex-row gap-2.5 rounded-2xl border border-zinc-800 bg-[#0c1210] p-3"
        >
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Enter a product seed keyword (e.g. leather wallet, ski gloves, headphones)..."
            className="flex-1 rounded-xl bg-[#070b0a] border border-zinc-800 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500"
            required
          />
          <button
            type="submit"
            disabled={searching || !searchQuery.trim()}
            className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold text-sm transition disabled:opacity-40"
          >
            {searching ? "Searching..." : "Search Keywords"}
          </button>
        </form>

        {error && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 px-4 py-3 text-xs text-rose-200">
            {error}
          </div>
        )}

        {/* Selected / Saved Keyword Chips for Quick Copy */}
        {pickedKeywords.length > 0 && (
          <div className="rounded-2xl border border-emerald-500/30 bg-[#0d1412] p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                Saved Keywords ({pickedKeywords.length})
              </span>
              <div className="flex items-center gap-3 text-xs">
                <button
                  type="button"
                  onClick={() => copyValue(pickedKeywords.join(", "), "All saved keywords")}
                  className="text-emerald-400 hover:underline font-medium"
                >
                  Copy All
                </button>
                <button
                  type="button"
                  onClick={() => setPickedKeywords([])}
                  className="text-zinc-400 hover:text-white"
                >
                  Clear
                </button>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {pickedKeywords.map((kw) => (
                <span
                  key={kw}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                >
                  {kw}
                  <button
                    type="button"
                    onClick={() => toggleKeyword(kw)}
                    className="text-emerald-200 hover:text-white font-bold"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Keyword Research Results */}
        <div className="rounded-2xl border border-zinc-800 bg-[#0c1210] overflow-hidden">
          <div className="px-4 py-3 border-b border-zinc-800 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Keyword Results ({filteredResults.length})
            </span>
            <div className="flex items-center gap-1.5">
              {(["ALL", "Low", "Medium", "High"] as const).map((level) => (
                <button
                  key={level}
                  type="button"
                  onClick={() => setFilterCompetition(level)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition ${
                    filterCompetition === level
                      ? "bg-emerald-500 text-zinc-950"
                      : "bg-zinc-900 text-zinc-400 hover:text-white"
                  }`}
                >
                  {level === "ALL" ? "All" : `${level} Comp`}
                </button>
              ))}
            </div>
          </div>

          {filteredResults.length === 0 ? (
            <div className="p-8 text-center text-sm text-zinc-500">
              Search a product keyword above to research long-tail phrases, competition levels, and buyer intent.
            </div>
          ) : (
            <div className="divide-y divide-zinc-800/70">
              {filteredResults.map((item) => {
                const isSaved = pickedKeywords.includes(item.keyword);
                return (
                  <div
                    key={item.keyword}
                    className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 hover:bg-zinc-900/40 transition"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-medium text-white truncate">
                          {item.keyword}
                        </p>
                        {item.inYourStore && (
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 shrink-0">
                            In Store
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 mt-1 text-[11px] text-zinc-400">
                        <span>{item.words} words</span>
                        <span>•</span>
                        <span>{item.intent}</span>
                        <span>•</span>
                        <span>Score: {item.demandScore}/100</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${
                          item.competition === "Low"
                            ? "bg-emerald-500/15 text-emerald-300"
                            : item.competition === "Medium"
                            ? "bg-amber-500/15 text-amber-300"
                            : "bg-rose-500/15 text-rose-300"
                        }`}
                      >
                        {item.competition}
                      </span>

                      <button
                        type="button"
                        onClick={() => copyValue(item.keyword, item.keyword)}
                        className="px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs text-zinc-200 transition"
                      >
                        Copy
                      </button>

                      <button
                        type="button"
                        onClick={() => toggleKeyword(item.keyword)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                          isSaved
                            ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                            : "bg-emerald-500 hover:bg-emerald-400 text-zinc-950"
                        }`}
                      >
                        {isSaved ? "Saved" : "Save"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}