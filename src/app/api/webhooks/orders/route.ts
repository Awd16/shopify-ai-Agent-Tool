import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { shopifyAdminRequest } from "../../../../lib/shopify";

export interface OrderAlert {
  id: string;
  orderNumber: string;
  totalPrice: string;
  currency: string;
  customerName: string;
  itemsSummary: string;
  paymentMethod?: string;
  billingAddress?: {
    name?: string;
    address1?: string;
    city?: string;
    country?: string;
    phone?: string;
  };
  shippingAddress?: {
    name?: string;
    address1?: string;
    city?: string;
    country?: string;
    phone?: string;
  };
  createdAt: string;
}

const globalForAlerts = globalThis as typeof globalThis & {
  __shopifyOrderAlerts?: OrderAlert[];
};

const alertsStore =
  globalForAlerts.__shopifyOrderAlerts ??
  (globalForAlerts.__shopifyOrderAlerts = []);

export function recordOrderAlert(
  input: Omit<OrderAlert, "id" | "createdAt"> & {
    id?: string;
    createdAt?: string;
  }
): OrderAlert {
  const alert: OrderAlert = {
    ...input,
    id: input.id || `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: input.createdAt || new Date().toISOString(),
  };

  if (!alertsStore.some((existing) => existing.orderNumber === alert.orderNumber)) {
    alertsStore.unshift(alert);
    if (alertsStore.length > 50) {
      alertsStore.length = 50;
    }
  }

  return alert;
}

function verifyShopifyHmac(
  rawBody: string,
  hmacHeader: string | null,
  secret: string
) {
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
      return NextResponse.json(
        { error: "Invalid HMAC signature" },
        { status: 401 }
      );
    }

    const payload = JSON.parse(rawBody);
    const items = Array.isArray(payload.line_items)
      ? payload.line_items
          .map(
            (item: { title?: string; quantity?: number }) =>
              `${item.title || "Item"} ×${item.quantity || 1}`
          )
          .join(", ")
      : "Order items";

    const customerName =
      [payload.customer?.first_name, payload.customer?.last_name]
        .filter(Boolean)
        .join(" ") ||
      payload.email ||
      "Guest Customer";

    const alert = recordOrderAlert({
      id: String(payload.id || `${Date.now()}`),
      orderNumber: payload.name || `#${payload.order_number || "New"}`,
      totalPrice: String(payload.total_price ?? "0.00"),
      currency: String(payload.currency ?? "USD"),
      customerName,
      itemsSummary: items,
      paymentMethod:
        typeof payload.tags === "string" && payload.tags.trim()
          ? payload.tags
          : "Shopify Checkout",
      billingAddress: payload.billing_address
        ? {
            name: payload.billing_address.name || customerName,
            address1: payload.billing_address.address1 || "",
            city: payload.billing_address.city || "",
            country: payload.billing_address.country || "",
            phone: payload.billing_address.phone || "",
          }
        : undefined,
      shippingAddress: payload.shipping_address
        ? {
            name: payload.shipping_address.name || customerName,
            address1: payload.shipping_address.address1 || "",
            city: payload.shipping_address.city || "",
            country: payload.shipping_address.country || "",
            phone: payload.shipping_address.phone || "",
          }
        : undefined,
      createdAt: payload.created_at || new Date().toISOString(),
    });

    return NextResponse.json({ ok: true, topic, alertId: alert.id });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Webhook error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  const since = req.nextUrl.searchParams.get("since");
  const sinceTime = since ? new Date(since).getTime() : NaN;

  // Fetch recent orders directly from Shopify so Vercel serverless instances share state
  try {
    const shopifyRes = await shopifyAdminRequest(
      "/orders.json?status=any&limit=10",
      { method: "GET" }
    );
    if (shopifyRes.ok) {
      const shopifyData = await shopifyRes.json();
      const orders = Array.isArray(shopifyData?.orders)
        ? shopifyData.orders
        : [];

      for (const ord of orders) {
        const items = Array.isArray(ord.line_items)
          ? ord.line_items
              .map(
                (item: { title?: string; quantity?: number }) =>
                  `${item.title || "Item"} ×${item.quantity || 1}`
              )
              .join(", ")
          : "Order items";

        const customerName =
          [ord.customer?.first_name, ord.customer?.last_name]
            .filter(Boolean)
            .join(" ") ||
          ord.billing_address?.first_name ||
          ord.email ||
          "Guest Customer";

        recordOrderAlert({
          id: String(ord.id || ord.order_number || Date.now()),
          orderNumber: ord.name || `#${ord.order_number || "New"}`,
          totalPrice: String(ord.total_price ?? "0.00"),
          currency: String(ord.currency ?? "USD"),
          customerName,
          itemsSummary: items,
          paymentMethod:
            typeof ord.tags === "string" && ord.tags.trim()
              ? ord.tags
              : ord.financial_status || "Pending",
          billingAddress: ord.billing_address
            ? {
                name: ord.billing_address.first_name || customerName,
                address1: ord.billing_address.address1 || "",
                city: ord.billing_address.city || "",
                country: ord.billing_address.country || "",
                phone: ord.billing_address.phone || "",
              }
            : undefined,
          shippingAddress: ord.shipping_address
            ? {
                name: ord.shipping_address.first_name || customerName,
                address1: ord.shipping_address.address1 || "",
                city: ord.shipping_address.city || "",
                country: ord.shipping_address.country || "",
                phone: ord.shipping_address.phone || "",
              }
            : undefined,
          createdAt: ord.created_at || new Date().toISOString(),
        });
      }
    }
  } catch {
    // Fall back to in-memory alertsStore if Shopify REST call is temporarily unavailable
  }

  if (!since || Number.isNaN(sinceTime)) {
    return NextResponse.json({ alerts: alertsStore.slice(0, 10) });
  }

  const newer = alertsStore.filter(
    (a) => new Date(a.createdAt).getTime() > sinceTime
  );

  return NextResponse.json({ alerts: newer });
}