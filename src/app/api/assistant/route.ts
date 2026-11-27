import { NextRequest, NextResponse } from "next/server";
import { shopifyAdminRequest } from "@/src/lib/shopify";

type AssistantPayload =
  | { type: "store_overview" }
  | { type: "list_products"; query?: string; limit?: number }
  | { type: "get_product"; productId: string | number }
  | {
      type: "update_product";
      productId: string | number;
      updates: {
        title?: string;
        body_html?: string;
        product_type?: string;
        status?: "active" | "draft" | "archived";
        price?: string;
      };
    }
  | {
      type: "delete_product";
      productId: string | number;
      confirmed?: boolean;
    };

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as AssistantPayload;

    switch (body.type) {
      case "store_overview": {
        const [shopRes, productsRes, ordersRes] = await Promise.all([
          shopifyAdminRequest("/shop.json", { method: "GET" }),
          shopifyAdminRequest("/products.json?limit=50", { method: "GET" }),
          shopifyAdminRequest("/orders.json?status=any&limit=10", { method: "GET" }),
        ]);

        const shopData = shopRes.ok ? await shopRes.json() : null;
        const productsData = productsRes.ok ? await productsRes.json() : { products: [] };
        const ordersData = ordersRes.ok ? await ordersRes.json() : { orders: [] };

        return NextResponse.json({
          success: true,
          shop: shopData?.shop ?? null,
          productCount: Array.isArray(productsData.products) ? productsData.products.length : 0,
          recentOrdersCount: Array.isArray(ordersData.orders) ? ordersData.orders.length : 0,
          recentOrders: ordersData.orders ?? [],
        });
      }

      case "list_products": {
        const limit = Math.min(Math.max(Number(body.limit) || 20, 1), 50);
        const params = new URLSearchParams({ limit: String(limit) });
        if (body.query?.trim()) {
          params.set("title", body.query.trim());
        }

        const res = await shopifyAdminRequest(`/products.json?${params.toString()}`, {
          method: "GET",
        });
        const data = await res.json();
        if (!res.ok) {
          return NextResponse.json(
            { success: false, error: data.errors || data.error || "Failed to fetch products" },
            { status: res.status }
          );
        }

        return NextResponse.json({ success: true, products: data.products ?? [] });
      }

      case "get_product": {
        const id = String(body.productId || "").trim();
        if (!id) {
          return NextResponse.json({ success: false, error: "Missing productId" }, { status: 400 });
        }

        const res = await shopifyAdminRequest(`/products/${id}.json`, { method: "GET" });
        const data = await res.json();
        if (!res.ok) {
          return NextResponse.json(
            { success: false, error: data.errors || data.error || "Product not found" },
            { status: res.status }
          );
        }

        return NextResponse.json({ success: true, product: data.product });
      }

      case "update_product": {
        const id = String(body.productId || "").trim();
        if (!id) {
          return NextResponse.json({ success: false, error: "Missing productId" }, { status: 400 });
        }

        const productPayload: Record<string, unknown> = {};
        if (body.updates.title !== undefined) productPayload.title = body.updates.title;
        if (body.updates.body_html !== undefined) productPayload.body_html = body.updates.body_html;
        if (body.updates.product_type !== undefined) productPayload.product_type = body.updates.product_type;
        if (body.updates.status !== undefined) productPayload.status = body.updates.status;

        if (body.updates.price !== undefined) {
          const currentRes = await shopifyAdminRequest(`/products/${id}.json`, { method: "GET" });
          const currentData = await currentRes.json();
          if (currentRes.ok && Array.isArray(currentData.product?.variants)) {
            productPayload.variants = currentData.product.variants.map((v: { id: number }) => ({
              id: v.id,
              price: String(body.updates.price),
            }));
          }
        }

        const res = await shopifyAdminRequest(`/products/${id}.json`, {
          method: "PUT",
          body: JSON.stringify({ product: productPayload }),
        });
        const data = await res.json();
        if (!res.ok) {
          return NextResponse.json(
            { success: false, error: data.errors || data.error || "Failed to update product" },
            { status: res.status }
          );
        }

        return NextResponse.json({ success: true, product: data.product });
      }

      case "delete_product": {
        const id = String(body.productId || "").trim();
        if (!id) {
          return NextResponse.json({ success: false, error: "Missing productId" }, { status: 400 });
        }

        const lookupRes = await shopifyAdminRequest(`/products/${id}.json`, { method: "GET" });
        const lookupData = await lookupRes.json();
        if (!lookupRes.ok || !lookupData.product) {
          return NextResponse.json(
            { success: false, error: lookupData.errors || lookupData.error || "Product not found" },
            { status: lookupRes.status || 404 }
          );
        }

        if (!body.confirmed) {
          return NextResponse.json({
            success: false,
            requiresConfirmation: true,
            product: {
              id: lookupData.product.id,
              title: lookupData.product.title,
              status: lookupData.product.status,
            },
            message: `Confirm permanently deleting "${lookupData.product.title}" (ID: ${lookupData.product.id})?`,
          });
        }

        const delRes = await shopifyAdminRequest(`/products/${id}.json`, { method: "DELETE" });
        if (!delRes.ok) {
          const errText = await delRes.text();
          return NextResponse.json(
            { success: false, error: errText || "Failed to delete product" },
            { status: delRes.status }
          );
        }

        return NextResponse.json({
          success: true,
          deletedProductId: id,
          title: lookupData.product.title,
        });
      }

      default:
        return NextResponse.json({ success: false, error: "Unknown action" }, { status: 400 });
    }
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Assistant error";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}