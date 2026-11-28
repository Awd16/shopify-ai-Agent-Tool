import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";

export interface OrderAlert {
  id: string;
  orderNumber: string;
  totalPrice: string;
  currency: string;
  customerName: string;
  itemsSummary: string;
  createdAt: string;
}

// Note: In-memory store works in long-lived Node servers; use Redis/DB on multi-instance serverless for strict durability.
const globalForAlerts = globalThis as typeof globalThis & {
  __shopifyOrderAlerts?: OrderAlert[];
};

const alertsStore =
  globalForAlerts.__shopifyOrderAlerts ?? (globalForAlerts.__shopifyOrderAlerts = []);

function verifyShopifyHmac(rawBody: string, hmacHeader: string | null, secret: string) {
  if (!hmacHeader || !secret) return false;
  const digest = crypto
    .createHmac("sha256", secret)
    .update(rawBody, "utf8")
    .digest("base64");

  const a = Buffer.from(digest, "utf8");
  const b = Buffer.from(hmacHeader, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function POST(req: NextRequest) {
  try {
const secret =
      process.env.SHOPIFY_WEBHOOK_SECRET ||
      process.env.SHOPIFY_CLIENT_SECRET ||
      "";
    const hmac = req.headers.get("x-shopify-hmac-sha256");
    const topic = req.headers.get("x-shopify-topic") || "orders/create";
    const rawBody = await req.text();

    if (!verifyShopifyHmac(rawBody, hmac, secret)) {
      return NextResponse.json({ error: "Invalid HMAC signature" }, { status: 401 });
    }

    const payload = JSON.parse(rawBody);
    const items = Array.isArray(payload.line_items)
      ? payload.line_items
          .map((item: { title?: string; quantity?: number }) => `${item.title || "Item"} ×${item.quantity || 1}`)
          .join(", ")
      : "Order items";

    const customerName =
      [payload.customer?.first_name, payload.customer?.last_name].filter(Boolean).join(" ") ||
      payload.email ||
      "Guest Customer";

    const alert: OrderAlert = {
      id: `${payload.id || Date.now()}-${Date.now()}`,
      orderNumber: payload.name || `#${payload.order_number || "New"}`,
      totalPrice: String(payload.total_price ?? "0.00"),
      currency: String(payload.currency ?? "USD"),
      customerName,
      itemsSummary: items,
      createdAt: payload.created_at || new Date().toISOString(),
    };

    alertsStore.unshift(alert);
    if (alertsStore.length > 50) {
      alertsStore.length = 50;
    }

    return NextResponse.json({ ok: true, topic, alertId: alert.id });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Webhook error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  const since = req.nextUrl.searchParams.get("since");
  if (!since) {
    return NextResponse.json({ alerts: alertsStore.slice(0, 10) });
  }

  const sinceTime = new Date(since).getTime();
  const newer = Number.isNaN(sinceTime)
    ? alertsStore.slice(0, 10)
    : alertsStore.filter((a) => new Date(a.createdAt).getTime() > sinceTime);

  return NextResponse.json({ alerts: newer });
}