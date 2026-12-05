import { NextRequest, NextResponse } from "next/server";
import { shopifyAdminRequest } from "../../../lib/shopify";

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

const FALLBACK_SHOPIFY_STORES = [
  "skullcandy.com",
  "kith.com",
  "gymshark.com",
  "allbirds.com",
  "brooklinen.com",
  "tentree.com",
  "mvmt.com",
  "puravidabracelets.com",
  "ruggable.com",
  "fashionnova.com",
];

function classifyKeyword(phrase: string): KeywordSuggestion {
  const clean = phrase.trim().toLowerCase().replace(/\s+/g, " ");
  const words = clean.split(/\s+/).filter(Boolean).length;

  const competition: KeywordSuggestion["competition"] =
    words >= 4 ? "Low" : words === 3 ? "Medium" : "High";

  const trendScore = Math.min(
    99,
    Math.max(42, 55 + words * 10 - (clean.length > 40 ? 8 : 0))
  );

  let intent: KeywordSuggestion["intent"] = "Broad";
  if (
    /\b(gift|for her|for him|birthday|christmas|wedding|mom|dad)\b/.test(clean)
  ) {
    intent = "Gift / Occasion";
  } else if (
    /\b(buy|price|cheap|best|custom|handmade|personalized|set|sale|deal)\b/.test(
      clean
    )
  ) {
    intent = "Buyer";
  } else if (words >= 3) {
    intent = "Style / Niche";
  }

  return {
    keyword: clean,
    tag: clean.slice(0, 28),
    words,
    trendScore,
    competition,
    intent,
  };
}

async function fetchAutocomplete(query: string): Promise<string[]> {
  try {
    const url = `https://suggestqueries.google.com/complete/search?client=firefox&q=${encodeURIComponent(
      query
    )}`;
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data?.[1])
      ? data[1].map((item: unknown) => String(item))
      : [];
  } catch {
    return [];
  }
}

function cleanDomain(raw: string): string {
  return raw
    .replace(/^https?:\/\//i, "")
    .replace(/\/.*$/, "")
    .trim()
    .toLowerCase();
}

async function discoverStoreDomains(
  seed: string,
  customDomain?: string
): Promise<string[]> {
  const domains = new Set<string>();

  if (customDomain) {
    const cleaned = cleanDomain(customDomain);
    if (cleaned) domains.add(cleaned);
  }

  const serpApiKey = (process.env.SERPAPI_KEY || "").trim();
  if (serpApiKey) {
    try {
      const q = `"${seed}" site:myshopify.com`;
      const serpUrl = `https://serpapi.com/search.json?engine=google&q=${encodeURIComponent(
        q
      )}&num=10&api_key=${encodeURIComponent(serpApiKey)}`;
      const res = await fetch(serpUrl, { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        const organic = Array.isArray(data?.organic_results)
          ? data.organic_results
          : [];
        for (const item of organic) {
          if (typeof item?.link === "string") {
            try {
              const host = new URL(item.link).hostname.toLowerCase();
              if (host) domains.add(host);
            } catch {
              // Skip invalid URL
            }
          }
        }
      }
    } catch {
      // Fall back to public Shopify store list
    }
  }

  for (const fallback of FALLBACK_SHOPIFY_STORES) {
    if (domains.size >= 8) break;
    domains.add(fallback);
  }

  return Array.from(domains).slice(0, 8);
}

async function fetchStoreProductsJson(
  domain: string,
  signal: AbortSignal
): Promise<unknown[]> {
  const endpoints = [
    `https://${domain}/collections/all/products.json?sort_by=best-selling&limit=30`,
    `https://${domain}/products.json?limit=30`,
  ];

  for (const url of endpoints) {
    try {
      const res = await fetch(url, {
        signal,
        headers: { Accept: "application/json" },
        cache: "no-store",
      });
      if (!res.ok) continue;
      const data = await res.json();
      if (Array.isArray(data?.products) && data.products.length > 0) {
        return data.products;
      }
    } catch {
      // Try next endpoint
    }
  }

  return [];
}

async function fetchStoreBestSellers(
  domain: string,
  seed: string,
  rank: number
): Promise<TopSellerStore | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);

  try {
    const rawProducts = await fetchStoreProductsJson(domain, controller.signal);
    if (rawProducts.length === 0) return null;

    const terms = seed
      .toLowerCase()
      .split(/\s+/)
      .filter((t) => t.length >= 2);

    const storeName = domain
      .replace(/^www\./, "")
      .replace(/\.myshopify\.com$/, "")
      .replace(/\.[a-z]+$/, "")
      .replace(/[-_]+/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase());

    const mapped: DiscoveredProduct[] = (
      rawProducts as Array<{
        id: number | string;
        title?: string;
        handle?: string;
        body_html?: string;
        product_type?: string;
        tags?: string[] | string;
        variants?: Array<{ price?: string }>;
        images?: Array<{ src?: string }>;
      }>
    ).map((p) => {
      const tagArray = Array.isArray(p.tags)
        ? p.tags.map((t) => String(t).trim()).filter(Boolean)
        : typeof p.tags === "string"
        ? p.tags
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean)
        : [];

      return {
        id: p.id,
        title: p.title || "Untitled Product",
        price: p.variants?.[0]?.price || "0.00",
        image: p.images?.[0]?.src || "",
        productType: p.product_type || "",
        tags: tagArray,
        descriptionHtml: p.body_html || "",
        storeDomain: domain,
        storeName,
        productUrl: p.handle
          ? `https://${domain}/products/${p.handle}`
          : `https://${domain}`,
      };
    });

    const keywordMatches = mapped.filter((item) => {
      const text = `${item.title} ${item.productType} ${item.tags.join(
        " "
      )}`.toLowerCase();
      return terms.some((term) => text.includes(term));
    });

    const selectedProducts =
      keywordMatches.length > 0
        ? keywordMatches.slice(0, 4)
        : mapped.slice(0, 2);

    return {
      storeDomain: domain,
      storeName,
      storeUrl: `https://${domain}`,
      rank,
      matchedProductsCount: keywordMatches.length,
      bestSellingProducts: selectedProducts,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const action = String(body?.action || "search");

    if (action === "import_product") {
      const title = String(body?.title || "").trim();
      const price = String(body?.price || "0.00").trim();
      const productType = String(body?.productType || "").trim();
      const descriptionHtml = String(body?.descriptionHtml || "").trim();
      const imageUrl = String(body?.image || "").trim();
      const status = body?.status === "active" ? "active" : "draft";
      const tags: string[] = Array.isArray(body?.tags)
        ? Array.from(
            new Set(
              body.tags.map((t: unknown) => String(t).trim()).filter(Boolean)
            )
          )
        : [];

      if (!title) {
        return NextResponse.json(
          { success: false, error: "Product title is required to import." },
          { status: 400 }
        );
      }

      const productPayload: Record<string, unknown> = {
        title,
        body_html: descriptionHtml || `<p>${title}</p>`,
        product_type: productType,
        tags: tags.join(", "),
        status,
        variants: [
          {
            price: price || "0.00",
            inventory_quantity: 10,
          },
        ],
      };

      if (imageUrl && /^https?:\/\//i.test(imageUrl)) {
        productPayload.images = [{ src: imageUrl }];
      }

      const createRes = await shopifyAdminRequest("/products.json", {
        method: "POST",
        body: JSON.stringify({ product: productPayload }),
      });

      const createdData = await createRes.json();
      if (!createRes.ok || !createdData?.product) {
        return NextResponse.json(
          {
            success: false,
            error:
              createdData?.errors ||
              createdData?.error ||
              "Failed to add product to your Shopify store.",
          },
          { status: createRes.status || 500 }
        );
      }

      return NextResponse.json({
        success: true,
        product: createdData.product,
      });
    }

    const seed = String(body?.seed || body?.keyword || "").trim();
    const customDomain = String(body?.storeDomain || "").trim();

    if (!seed) {
      return NextResponse.json(
        { success: false, error: "Enter a product keyword to search." },
        { status: 400 }
      );
    }

    const [baseSuggestions, bestSuggestions, buySuggestions, domains] =
      await Promise.all([
        fetchAutocomplete(seed),
        fetchAutocomplete(`best ${seed}`),
        fetchAutocomplete(`buy ${seed}`),
        discoverStoreDomains(seed, customDomain),
      ]);

    const fallbackTerms = [
      seed,
      `best ${seed}`,
      `buy ${seed} online`,
      `${seed} price`,
      `${seed} for sale`,
      `affordable ${seed}`,
      `premium ${seed}`,
      `${seed} gift`,
      `${seed} for men`,
      `${seed} for women`,
    ];

    const uniquePhrases = Array.from(
      new Set(
        [
          ...baseSuggestions,
          ...bestSuggestions,
          ...buySuggestions,
          ...fallbackTerms,
        ]
          .map((s) => s.trim().toLowerCase().replace(/\s+/g, " "))
          .filter((s) => s.length >= 2 && s.length <= 60)
      )
    ).slice(0, 18);

    const keywords = uniquePhrases.map(classifyKeyword);
    const tags = Array.from(
      new Set(keywords.map((item) => item.tag).filter(Boolean))
    );

    const storeChecks = await Promise.all(
      domains.map((domain, idx) => fetchStoreBestSellers(domain, seed, idx + 1))
    );

    const topSellers = storeChecks
      .filter((s): s is TopSellerStore => s !== null)
      .sort((a, b) => b.matchedProductsCount - a.matchedProductsCount);

    return NextResponse.json({
      success: true,
      seed,
      keywords,
      tags,
      topSellers,
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Keyword & seller search error";
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}