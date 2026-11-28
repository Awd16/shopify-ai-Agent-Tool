import { NextRequest, NextResponse } from "next/server";
import { shopifyAdminRequest } from "../../../lib/shopify";

interface KeywordMetric {
  keyword: string;
  tag: string;
  words: number;
  demandScore: number;
  competition: "Low" | "Medium" | "High";
  intent: "Buyer" | "Gift / Occasion" | "Style / Niche" | "Broad";
  inYourStore: boolean;
}

function classifyKeyword(phrase: string, existingText: string): KeywordMetric {
  const clean = phrase.trim().toLowerCase();
  const words = clean.split(/\s+/).filter(Boolean).length;

  const competition: "Low" | "Medium" | "High" =
    words >= 4 ? "Low" : words === 3 ? "Medium" : "High";

  const demandScore = Math.min(
    98,
    Math.max(35, 52 + words * 11 - (clean.length > 35 ? 10 : 0))
  );

  let intent: KeywordMetric["intent"] = "Broad";
  if (/\b(gift|for her|for him|birthday|christmas|wedding|mom|dad)\b/.test(clean)) {
    intent = "Gift / Occasion";
  } else if (/\b(buy|price|cheap|best|custom|handmade|personalized|set)\b/.test(clean)) {
    intent = "Buyer";
  } else if (words >= 3) {
    intent = "Style / Niche";
  }

  return {
    keyword: clean,
    tag: clean.slice(0, 25),
    words,
    demandScore,
    competition,
    intent,
    inYourStore: existingText.includes(clean),
  };
}

async function fetchAutocompleteSuggestions(seed: string): Promise<string[]> {
  try {
    const url = `https://suggestqueries.google.com/complete/search?client=firefox&q=${encodeURIComponent(
      seed
    )}`;
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data?.[1]) ? data[1].map((s: unknown) => String(s)) : [];
  } catch {
    return [];
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const seed = String(body.seed || "").trim();

    if (!seed) {
      return NextResponse.json(
        { success: false, error: "Enter a keyword to search." },
        { status: 400 }
      );
    }

    const [baseSuggestions, giftSuggestions, bestSuggestions, productsRes] = await Promise.all([
      fetchAutocompleteSuggestions(seed),
      fetchAutocompleteSuggestions(`${seed} gift`),
      fetchAutocompleteSuggestions(`best ${seed}`),
      shopifyAdminRequest("/products.json?limit=50", { method: "GET" }),
    ]);

    let existingText = "";
    if (productsRes.ok) {
      const pData = await productsRes.json();
      const list = Array.isArray(pData.products) ? pData.products : [];
      existingText = list
        .map((p: { title?: string; tags?: string }) => `${p.title || ""} ${p.tags || ""}`)
        .join(" ")
        .toLowerCase();
    }

    const fallbackModifiers = [
      seed,
      `handmade ${seed}`,
      `custom ${seed}`,
      `${seed} gift`,
      `${seed} for her`,
      `${seed} for him`,
      `minimalist ${seed}`,
      `personalized ${seed}`,
      `${seed} set`,
      `vintage ${seed}`,
    ];

    const uniquePhrases = Array.from(
      new Set(
        [...baseSuggestions, ...giftSuggestions, ...bestSuggestions, ...fallbackModifiers]
          .map((s) => s.trim().toLowerCase())
          .filter((s) => s.length >= 2 && s.length <= 60)
      )
    ).slice(0, 24);

    const results = uniquePhrases.map((phrase) => classifyKeyword(phrase, existingText));

    return NextResponse.json({
      success: true,
      seed,
      results,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Keyword research error";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}