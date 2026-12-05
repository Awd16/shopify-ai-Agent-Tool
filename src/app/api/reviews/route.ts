import { NextRequest, NextResponse } from "next/server";
import { shopifyAdminRequest } from "../../../lib/shopify";

interface ShopifyProductItem {
  id: number | string;
  title?: string;
  product_type?: string;
  vendor?: string;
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

const POSITIVE_CUES: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /\b(waterproof|dry|weatherproof)\b/i, label: "Strong weather / waterproof performance" },
  { pattern: /\b(quality|durable|sturdy|well-made|top quality)\b/i, label: "High build quality & durability" },
  { pattern: /\b(comfort|comfortable|soft|warm|cozy|lightweight)\b/i, label: "Comfortable feel & wearability" },
  { pattern: /\b(fast|quick|on time|early)\b/i, label: "Smooth / timely delivery experience" },
  { pattern: /\b(love|great|awesome|excellent|amazing|perfect|good)\b/i, label: "Overall positive buyer reception" },
  { pattern: /\b(value|worth it|affordable|great price)\b/i, label: "Good perceived value for price" },
];

const NEGATIVE_CUES: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /\b(small|tight|narrow|runs small|size up)\b/i, label: "Sizing runs small / tight fit feedback" },
  { pattern: /\b(large|big|loose|baggy|runs large)\b/i, label: "Sizing runs large / loose fit feedback" },
  { pattern: /\b(delay|delayed|late|slow shipping|took \d+ days)\b/i, label: "Shipping or delivery delay mentioned" },
  { pattern: /\b(cheap|flimsy|broke|broken|leaked|leak|defect)\b/i, label: "Durability or defect concern raised" },
  { pattern: /\b(expensive|overpriced|pricey)\b/i, label: "Price sensitivity noted by reviewer" },
  { pattern: /\b(disappointed|bad|poor|worst|return|refund)\b/i, label: "Dissatisfaction / potential return risk" },
];

function analyzeHeuristic(
  productId: string,
  productTitle: string,
  reviewText: string
): ReviewAnalysisResult {
  const positiveHighlights: string[] = [];
  const painPoints: string[] = [];

  for (const cue of POSITIVE_CUES) {
    if (cue.pattern.test(reviewText)) {
      positiveHighlights.push(cue.label);
    }
  }

  for (const cue of NEGATIVE_CUES) {
    if (cue.pattern.test(reviewText)) {
      painPoints.push(cue.label);
    }
  }

  if (positiveHighlights.length === 0 && painPoints.length === 0) {
    positiveHighlights.push("Feedback logged for product quality tracking");
  }

  const rawScore =
    72 + positiveHighlights.length * 9 - painPoints.length * 16;
  const satisfactionScore = Math.max(12, Math.min(98, rawScore));

  let sentimentLabel: ReviewAnalysisResult["sentimentLabel"] = "Mixed / Neutral";
  if (satisfactionScore >= 70 && painPoints.length <= 1) {
    sentimentLabel = "Positive";
  } else if (satisfactionScore < 45) {
    sentimentLabel = "Negative";
  }

  const recommendation =
    painPoints.length > 0
      ? `For "${productTitle}", address ${painPoints[0].toLowerCase()} in the product listing details and monitor fulfillment or sizing feedback across upcoming orders.`
      : `For "${productTitle}", highlight ${positiveHighlights[0].toLowerCase()} in product copy, ad creatives, and storefront tags to boost conversions.`;

  return {
    productId,
    productTitle,
    sentimentLabel,
    satisfactionScore,
    positiveHighlights: positiveHighlights.slice(0, 4),
    painPoints: painPoints.slice(0, 4),
    recommendation,
    source: "heuristic",
  };
}

async function analyzeWithGemini(
  productId: string,
  productTitle: string,
  reviewText: string
): Promise<ReviewAnalysisResult | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  try {
    const prompt = [
      "You are an e-commerce review analyst. Analyze the customer review for the product below.",
      `Product: ${productTitle}`,
      `Review: ${reviewText}`,
      "Return ONLY valid JSON with keys:",
      'sentimentLabel ("Positive" | "Mixed / Neutral" | "Negative"),',
      "satisfactionScore (number 0-100),",
      "positiveHighlights (array of up to 3 short strings),",
      "painPoints (array of up to 3 short strings),",
      "recommendation (one concise actionable seller recommendation).",
    ].join("\n");

    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
      apiKey
    )}`;

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: "application/json" },
      }),
    });

    if (!res.ok) return null;
    const data = await res.json();
    const rawText =
      data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    if (!rawText) return null;

    const parsed = JSON.parse(rawText);
    const score = Math.max(
      0,
      Math.min(100, Number(parsed?.satisfactionScore) || 70)
    );
    const label: ReviewAnalysisResult["sentimentLabel"] =
      parsed?.sentimentLabel === "Positive" ||
      parsed?.sentimentLabel === "Mixed / Neutral" ||
      parsed?.sentimentLabel === "Negative"
        ? parsed.sentimentLabel
        : score >= 70
        ? "Positive"
        : score >= 45
        ? "Mixed / Neutral"
        : "Negative";

    return {
      productId,
      productTitle,
      sentimentLabel: label,
      satisfactionScore: score,
      positiveHighlights: Array.isArray(parsed?.positiveHighlights)
        ? parsed.positiveHighlights.map((s: unknown) => String(s)).slice(0, 4)
        : [],
      painPoints: Array.isArray(parsed?.painPoints)
        ? parsed.painPoints.map((s: unknown) => String(s)).slice(0, 4)
        : [],
      recommendation:
        typeof parsed?.recommendation === "string" && parsed.recommendation.trim()
          ? parsed.recommendation.trim()
          : `Review feedback for "${productTitle}" and update listing copy where needed.`,
      source: "gemini",
    };
  } catch {
    return null;
  }
}

export async function GET() {
  try {
    const res = await shopifyAdminRequest("/products.json?limit=250", {
      method: "GET",
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      return NextResponse.json(
        {
          success: false,
          error:
            errData?.errors ||
            errData?.error ||
            "Failed to load live Shopify products.",
        },
        { status: res.status }
      );
    }

    const data = await res.json();
    const rawProducts: ShopifyProductItem[] = Array.isArray(data?.products)
      ? data.products
      : [];

    const products = rawProducts.map((p) => ({
      id: String(p.id),
      title: p.title || `Product #${p.id}`,
      productType: p.product_type || "",
    }));

    return NextResponse.json({ success: true, products });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to load products";
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const productId = String(body?.productId || "").trim();
    const productTitle = String(body?.productTitle || "").trim();
    const reviewText = String(body?.reviewText || "").trim();

    if (!reviewText) {
      return NextResponse.json(
        { success: false, error: "Enter customer review text to analyze." },
        { status: 400 }
      );
    }

    const resolvedTitle = productTitle || "Selected Store Product";
    const geminiResult = await analyzeWithGemini(
      productId,
      resolvedTitle,
      reviewText
    );
    const analysis =
      geminiResult ||
      analyzeHeuristic(productId, resolvedTitle, reviewText);

    return NextResponse.json({
      success: true,
      analysis,
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to analyze review";
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}