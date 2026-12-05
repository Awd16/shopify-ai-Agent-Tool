import { NextResponse } from "next/server";
import { shopifyAdminRequest } from "../../../lib/shopify";

interface ShopifyProduct {
  id: number | string;
  title?: string;
  status?: string;
  product_type?: string;
  variants?: Array<{ price?: string; inventory_quantity?: number }>;
}

interface ShopifyOrder {
  id: number | string;
  name?: string;
  total_price?: string;
  currency?: string;
  financial_status?: string;
  created_at?: string;
  line_items?: Array<{
    product_id?: number | string | null;
    title?: string;
    quantity?: number;
    price?: string;
  }>;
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
            "Failed to fetch live Shopify products",
        },
        { status: productsRes.status }
      );
    }

    const productsData = await productsRes.json();
    const products: ShopifyProduct[] = Array.isArray(productsData?.products)
      ? productsData.products
      : [];

    let orders: ShopifyOrder[] = [];
    let ordersRestricted = false;

    if (ordersRes.ok) {
      const ordersData = await ordersRes.json();
      orders = Array.isArray(ordersData?.orders) ? ordersData.orders : [];
    } else {
      ordersRestricted = true;
    }

    const activeProducts = products.filter((p) => p.status === "active").length;
    const draftProducts = products.filter((p) => p.status === "draft").length;
    const totalInventoryUnits = products.reduce((sum, p) => {
      const qty =
        p.variants?.reduce(
          (vSum, v) => vSum + (Number(v.inventory_quantity) || 0),
          0
        ) || 0;
      return sum + qty;
    }, 0);

    const currency = orders[0]?.currency || "USD";
    const totalRevenue = orders.reduce(
      (sum, ord) => sum + (parseFloat(String(ord.total_price || "0")) || 0),
      0
    );
    const totalOrders = orders.length;
    const averageOrderValue =
      totalOrders > 0 ? totalRevenue / totalOrders : 0;

    // Aggregate top products by units sold from orders (or fall back to active catalog items)
    const productSalesMap = new Map<
      string,
      { title: string; unitsSold: number; revenue: number; status: string }
    >();

    for (const ord of orders) {
      const items = Array.isArray(ord.line_items) ? ord.line_items : [];
      for (const item of items) {
        const title = (item.title || "Untitled Item").trim();
        const qty = Number(item.quantity) || 1;
        const lineRevenue = (parseFloat(String(item.price || "0")) || 0) * qty;
        const current = productSalesMap.get(title) || {
          title,
          unitsSold: 0,
          revenue: 0,
          status: "Ordered",
        };
        current.unitsSold += qty;
        current.revenue += lineRevenue;
        productSalesMap.set(title, current);
      }
    }

    let topProducts = Array.from(productSalesMap.values())
      .sort((a, b) => b.unitsSold - a.unitsSold)
      .slice(0, 6);

    if (topProducts.length === 0) {
      topProducts = products.slice(0, 6).map((p) => ({
        title: p.title || "Untitled Product",
        unitsSold: 0,
        revenue: parseFloat(String(p.variants?.[0]?.price || "0")) || 0,
        status: p.status || "active",
      }));
    }

    return NextResponse.json({
      success: true,
      updatedAt: new Date().toISOString(),
      currency,
      kpis: {
        totalProducts: products.length,
        activeProducts,
        draftProducts,
        totalInventoryUnits,
        totalOrders,
        totalRevenue: Number(totalRevenue.toFixed(2)),
        averageOrderValue: Number(averageOrderValue.toFixed(2)),
      },
      ordersRestricted,
      topProducts,
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to load analytics";
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}