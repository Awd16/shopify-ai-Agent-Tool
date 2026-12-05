import { NextResponse } from "next/server";
import { shopifyAdminRequest } from "../../../lib/shopify";

interface ShopifyCustomer {
  id: number | string;
  first_name?: string;
  last_name?: string;
  email?: string;
  orders_count?: number;
  total_spent?: string;
  updated_at?: string;
  created_at?: string;
  last_order_id?: number | string | null;
}

interface ShopifyOrder {
  id: number | string;
  created_at?: string;
  total_price?: string;
  currency?: string;
  email?: string;
  customer?: {
    id?: number | string;
    first_name?: string;
    last_name?: string;
    email?: string;
  };
}

export type RfmTier =
  | "VIP Champion"
  | "Loyal Customer"
  | "At Risk"
  | "Lost / Churned";

export interface SegmentedCustomer {
  id: string;
  name: string;
  email: string;
  ordersCount: number;
  totalSpent: number;
  recencyDays: number;
  recencyLabel: string;
  tier: RfmTier;
  retentionStrategy: string;
}



function classifyRfm(
  ordersCount: number,
  totalSpent: number,
  recencyDays: number
): { tier: RfmTier; retentionStrategy: string } {
  if (recencyDays <= 30 && (ordersCount >= 4 || totalSpent >= 500)) {
    return {
      tier: "VIP Champion",
      retentionStrategy:
        "Offer early access to new product drops & VIP loyalty perks.",
    };
  }
  if (recencyDays <= 60 && ordersCount >= 2) {
    return {
      tier: "Loyal Customer",
      retentionStrategy:
        "Reward with automated cross-sell discounts on frequently viewed items.",
    };
  }
  if (recencyDays > 60 && recencyDays <= 110) {
    return {
      tier: "At Risk",
      retentionStrategy:
        "Trigger an AI re-engagement email with an exclusive 15% discount code.",
    };
  }
  return {
    tier: "Lost / Churned",
    retentionStrategy:
      "Send 'We miss you' win-back sequence with survey inquiry.",
  };
}

function formatRecency(days: number): string {
  if (days <= 0) return "Today";
  if (days === 1) return "1 day ago";
  return `${days} days ago`;
}

export async function GET() {
  try {
    const [customersRes, ordersRes] = await Promise.all([
      shopifyAdminRequest("/customers.json?limit=250", { method: "GET" }),
      shopifyAdminRequest("/orders.json?status=any&limit=250", {
        method: "GET",
      }),
    ]);

    const nowMs = Date.now();
    let currency = "USD";
    const lastOrderByCustomer = new Map<string, number>();
    const orders: ShopifyOrder[] = [];

    if (ordersRes.ok) {
      const ordersData = await ordersRes.json();
      const rawOrders: ShopifyOrder[] = Array.isArray(ordersData?.orders)
        ? ordersData.orders
        : [];
      orders.push(...rawOrders);
      if (rawOrders[0]?.currency) currency = rawOrders[0].currency;

      for (const ord of rawOrders) {
        const key = String(
          ord.customer?.id || ord.email || ord.customer?.email || ""
        ).toLowerCase();
        if (!key || !ord.created_at) continue;
        const ts = new Date(ord.created_at).getTime();
        if (!Number.isNaN(ts)) {
          const prev = lastOrderByCustomer.get(key) || 0;
          if (ts > prev) lastOrderByCustomer.set(key, ts);
        }
      }
    }

    const segmented: SegmentedCustomer[] = [];
    let restrictedNotice = false;

    if (customersRes.ok) {
      const customersData = await customersRes.json();
      const rawCustomers: ShopifyCustomer[] = Array.isArray(
        customersData?.customers
      )
        ? customersData.customers
        : [];

      for (const c of rawCustomers) {
        const id = String(c.id);
        const fullName =
          `${c.first_name || ""} ${c.last_name || ""}`.trim() ||
          c.email ||
          `Customer #${id}`;
        const email = c.email || "No email on file";
        const ordersCount = Number(c.orders_count) || 0;
        const totalSpent = parseFloat(String(c.total_spent || "0")) || 0;

        const orderTs =
          lastOrderByCustomer.get(id.toLowerCase()) ||
          lastOrderByCustomer.get(email.toLowerCase()) ||
          new Date(c.updated_at || c.created_at || nowMs).getTime();

        const recencyDays = Math.max(
          0,
          Math.floor((nowMs - orderTs) / (1000 * 60 * 60 * 24))
        );
        const { tier, retentionStrategy } = classifyRfm(
          ordersCount,
          totalSpent,
          recencyDays
        );

        segmented.push({
          id,
          name: fullName,
          email,
          ordersCount,
          totalSpent: Number(totalSpent.toFixed(2)),
          recencyDays,
          recencyLabel: formatRecency(recencyDays),
          tier,
          retentionStrategy,
        });
      }
    } else if (orders.length > 0) {
      // Fallback: derive RFM profiles directly from live orders if /customers.json is restricted
      const map = new Map<
        string,
        {
          id: string;
          name: string;
          email: string;
          ordersCount: number;
          totalSpent: number;
          lastTs: number;
        }
      >();

      for (const ord of orders) {
        const email = (ord.email || ord.customer?.email || "").trim();
        const id = String(ord.customer?.id || email || ord.id);
        const name =
          `${ord.customer?.first_name || ""} ${
            ord.customer?.last_name || ""
          }`.trim() ||
          email ||
          `Buyer #${id}`;
        const ts = ord.created_at ? new Date(ord.created_at).getTime() : nowMs;
        const spent = parseFloat(String(ord.total_price || "0")) || 0;

        const existing = map.get(id) || {
          id,
          name,
          email: email || "Guest checkout",
          ordersCount: 0,
          totalSpent: 0,
          lastTs: 0,
        };
        existing.ordersCount += 1;
        existing.totalSpent += spent;
        if (ts > existing.lastTs) existing.lastTs = ts;
        map.set(id, existing);
      }

      for (const item of map.values()) {
        const recencyDays = Math.max(
          0,
          Math.floor((nowMs - item.lastTs) / (1000 * 60 * 60 * 24))
        );
        const { tier, retentionStrategy } = classifyRfm(
          item.ordersCount,
          item.totalSpent,
          recencyDays
        );
        segmented.push({
          id: item.id,
          name: item.name,
          email: item.email,
          ordersCount: item.ordersCount,
          totalSpent: Number(item.totalSpent.toFixed(2)),
          recencyDays,
          recencyLabel: formatRecency(recencyDays),
          tier,
          retentionStrategy,
        });
      }
    } else {
      restrictedNotice = true;
    }

    segmented.sort((a, b) => b.totalSpent - a.totalSpent);

    return NextResponse.json({
      success: true,
      updatedAt: new Date().toISOString(),
      currency,
      restrictedNotice,
      customers: segmented,
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error
        ? error.message
        : "Failed to load customer RFM data";
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}