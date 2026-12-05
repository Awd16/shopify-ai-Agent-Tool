import { NextResponse } from "next/server";
import { shopifyAdminRequest } from "../../../lib/shopify";

interface ShopifyVariant {
  price?: string;
  inventory_quantity?: number;
}

interface ShopifyProduct {
  id: number | string;
  title?: string;
  status?: string;
  product_type?: string;
  variants?: ShopifyVariant[];
}

interface ShopifyOrder {
  id: number | string;
  total_price?: string;
  currency?: string;
}

export interface AdvisorActionItem {
  id: string;
  priority: "PO — Critical" | "Growth — High" | "Catalog — Medium";
  title: string;
  impactLabel: string;
  detail: string;
}

export interface AdvisorReport {
  healthScore: number;
  gradeLabel: string;
  executiveSummary: string;
  actions: AdvisorActionItem[];
  source: "gemini" | "live-metrics";
  generatedAt: string;
}

function buildLiveHeuristicAdvisor(
  products: ShopifyProduct[],
  orders: ShopifyOrder[],
  currency: string
): AdvisorReport {
  const totalProducts = products.length;
  const activeProducts = products.filter((p) => p.status === "active").length;
  const draftProducts = products.filter((p) => p.status === "draft").length;

  const lowStockProducts = products.filter((p) => {
    const qty =
      p.variants?.reduce(
        (sum, v) => sum + (Number(v.inventory_quantity) || 0),
        0
      ) || 0;
    return qty <= 10;
  });

  const outOfStockProducts = products.filter((p) => {
    const qty =
      p.variants?.reduce(
        (sum, v) => sum + (Number(v.inventory_quantity) || 0),
        0
      ) || 0;
    return qty === 0;
  });

  const totalRevenue = orders.reduce(
    (sum, ord) => sum + (parseFloat(String(ord.total_price || "0")) || 0),
    0
  );

  let score = 78;
  if (totalProducts > 0) score += 6;
  if (activeProducts >= Math.max(1, Math.floor(totalProducts * 0.7))) score += 5;
  if (orders.length > 0) score += 6;
  score -= Math.min(18, outOfStockProducts.length * 6 + lowStockProducts.length * 2);
  const healthScore = Math.max(35, Math.min(99, score));

  const gradeLabel =
    healthScore >= 85
      ? "Grade: A (Optimal)"
      : healthScore >= 70
      ? "Grade: B (Healthy)"
      : "Grade: C (Needs Attention)";

  const executiveSummary =
    totalProducts === 0
      ? `Your connected Shopify store currently has 0 products listed and ${orders.length} order(s) (${currency} ${totalRevenue.toFixed(
          2
        )}). Publish active products and configure inventory tracking to begin generating live operational recommendations.`
      : `Store catalog has ${totalProducts} product(s) (${activeProducts} active, ${draftProducts} draft) across ${orders.length} order(s) totaling ${currency} ${totalRevenue.toFixed(
          2
        )}. ${
          lowStockProducts.length > 0
            ? `${lowStockProducts.length} product(s) are at or below 10 units in stock and require replenishment review.`
            : "Inventory stock levels across your catalog look well-balanced."
        }`;

  const actions: AdvisorActionItem[] = [];

  if (lowStockProducts.length > 0) {
    const target = lowStockProducts[0];
    const targetQty =
      target.variants?.reduce(
        (sum, v) => sum + (Number(v.inventory_quantity) || 0),
        0
      ) || 0;
    const estValue =
      (parseFloat(String(target.variants?.[0]?.price || "25")) || 25) * 15;

    actions.push({
      id: "low-stock-restock",
      priority: "PO — Critical",
      title: `Restock Alert: ${target.title || "Low-Stock Product"} (${targetQty} units left)`,
      impactLabel: `Impact: ~${currency} ${estValue.toFixed(0)} protected sales`,
      detail: `Current available stock is ${targetQty} unit(s). Replenish inventory promptly to avoid stockouts on active demand.`,
    });
  }

  if (draftProducts > 0) {
    actions.push({
      id: "publish-drafts",
      priority: "Catalog — Medium",
      title: `Review & Publish ${draftProducts} Draft Product(s)`,
      impactLabel: `Impact: ${draftProducts} listing(s) ready for storefront`,
      detail: `You have ${draftProducts} draft product(s) in Shopify. Audit titles, tags, and pricing, then set status to Active to increase storefront visibility.`,
    });
  }

  actions.push({
    id: "revenue-optimization",
    priority: "Growth — High",
    title: "Optimize High-Margin Listings & Keyword Tags",
    impactLabel: `Impact: ${activeProducts} active product(s) live`,
    detail: `Pair your /keywords research tags with /competitors price checks to refine margins and improve search discovery across your store.`,
  });

  return {
    healthScore,
    gradeLabel,
    executiveSummary,
    actions,
    source: "live-metrics",
    generatedAt: new Date().toISOString(),
  };
}

async function synthesizeWithGemini(
  products: ShopifyProduct[],
  orders: ShopifyOrder[],
  currency: string,
  fallback: AdvisorReport
): Promise<AdvisorReport> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return fallback;

  try {
    const compactProducts = products.slice(0, 25).map((p) => ({
      title: p.title,
      status: p.status,
      price: p.variants?.[0]?.price || "0.00",
      stock:
        p.variants?.reduce(
          (s, v) => s + (Number(v.inventory_quantity) || 0),
          0
        ) || 0,
    }));

    const totalRevenue = orders.reduce(
      (sum, ord) => sum + (parseFloat(String(ord.total_price || "0")) || 0),
      0
    );

    const prompt = [
      "You are an autonomous Shopify store advisor. Given live store data below, produce an executive health report.",
      `Currency: ${currency}`,
      `Orders Count: ${orders.length}, Total Revenue: ${totalRevenue.toFixed(2)}`,
      `Products (${products.length} total): ${JSON.stringify(compactProducts)}`,
      "Return ONLY valid JSON with:",
      "healthScore (number 0-100),",
      'gradeLabel (string, e.g. "Grade: A (Optimal)"),',
      "executiveSummary (2 concise sentences grounded in the actual product/order numbers above),",
      'actions (array of 3 objects with id, priority as "PO — Critical" | "Growth — High" | "Catalog — Medium", title, impactLabel, detail).',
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

    if (!res.ok) return fallback;
    const data = await res.json();
    const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    if (!raw) return fallback;

    const parsed = JSON.parse(raw);
    const healthScore = Math.max(
      0,
      Math.min(100, Number(parsed?.healthScore) || fallback.healthScore)
    );
    const actions: AdvisorActionItem[] = Array.isArray(parsed?.actions)
      ? parsed.actions.slice(0, 4).map((a: Record<string, unknown>, i: number) => ({
          id: String(a?.id || `action-${i}`),
          priority:
            a?.priority === "PO — Critical" ||
            a?.priority === "Growth — High" ||
            a?.priority === "Catalog — Medium"
              ? a.priority
              : "Growth — High",
          title: String(a?.title || "Store Optimization Action"),
          impactLabel: String(a?.impactLabel || "Live Store Impact"),
          detail: String(a?.detail || ""),
        }))
      : fallback.actions;

    return {
      healthScore,
      gradeLabel:
        typeof parsed?.gradeLabel === "string" && parsed.gradeLabel.trim()
          ? parsed.gradeLabel.trim()
          : fallback.gradeLabel,
      executiveSummary:
        typeof parsed?.executiveSummary === "string" &&
        parsed.executiveSummary.trim()
          ? parsed.executiveSummary.trim()
          : fallback.executiveSummary,
      actions: actions.length > 0 ? actions : fallback.actions,
      source: "gemini",
      generatedAt: new Date().toISOString(),
    };
  } catch {
    return fallback;
  }
}

export async function GET() {
  try {
    const [productsRes, ordersRes] = await Promise.all([
      shopifyAdminRequest("/products.json?limit=250", { method: "GET" }),
      shopifyAdminRequest("/orders.json?status=any&limit=250", {
        method: "GET",
      }),
    ]);

    if (!productsRes.ok) {
      const errData = await productsRes.json().catch(() => ({}));
      return NextResponse.json(
        {
          success: false,
          error:
            errData?.errors ||
            errData?.error ||
            "Failed to load live Shopify products for Advisor.",
        },
        { status: productsRes.status }
      );
    }

    const productsData = await productsRes.json();
    const products: ShopifyProduct[] = Array.isArray(productsData?.products)
      ? productsData.products
      : [];

    let orders: ShopifyOrder[] = [];
    if (ordersRes.ok) {
      const ordersData = await ordersRes.json();
      orders = Array.isArray(ordersData?.orders) ? ordersData.orders : [];
    }

    const currency = orders[0]?.currency || "USD";
    const heuristic = buildLiveHeuristicAdvisor(products, orders, currency);
    const report = await synthesizeWithGemini(
      products,
      orders,
      currency,
      heuristic
    );

    return NextResponse.json({
      success: true,
      report,
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error
        ? error.message
        : "Failed to synthesize store advisor report";
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}