import { NextRequest, NextResponse } from "next/server";
import { shopifyAdminRequest } from "../../../lib/shopify";

type UserRole = "admin" | "customer";

type BasePayload = {
  role?: UserRole;
};

type AssistantPayload = BasePayload &
  (
    | { type: "store_overview" }
    | { type: "recent_orders"; limit?: number }
    | { type: "catalog_products"; query?: string; limit?: number }
    | { type: "list_products"; query?: string; limit?: number }
    | { type: "get_product"; productId: string | number }
    | {
        type: "update_product";
        productId: string | number;
        updates: {
          title?: string;
          body_html?: string;
          product_type?: string;
          vendor?: string;
          tags?: string;
          status?: "active" | "draft" | "archived";
          price?: string;
          compare_at_price?: string | null;
          sku?: string;
          barcode?: string;
          inventory_quantity?: number;
        };
      }
    | {
        type: "apply_product_discount";
        productId: string | number;
        percentOff: number;
      }
    | {
        type: "create_discount_code";
        code: string;
        percentOff: number;
        title?: string;
      }
    | {
        type: "delete_product";
        productId: string | number;
        confirmed?: boolean;
      }
    | {
        type: "purchase_order";
        productId?: string | number;
        productQuery?: string;
        quantity?: number;
        customerEmail?: string;
      }
  );

const CUSTOMER_ALLOWED_TYPES = new Set<AssistantPayload["type"]>([
  "catalog_products",
  "purchase_order",
]);

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as AssistantPayload & {
  userEmail?: string;
  userName?: string;
};

const ADMIN_EMAIL = "azibbutt94@gmail.com"; 

function isAzibAdmin(user?: { name?: string | null; email?: string | null } | null): boolean {
  if (!user) return false;
  const email = (user.email || "").trim().toLowerCase();
  const name = (user.name || "").trim().toLowerCase();

  return email === ADMIN_EMAIL.toLowerCase() || name === "azib butt";
}

    switch (body.type) {
      case "catalog_products": {
        const limit = Math.min(Math.max(Number(body.limit) || 20, 1), 50);
        const res = await shopifyAdminRequest(`/products.json?status=active&limit=${limit}`, {
          method: "GET",
        });
        const data = await res.json();
        if (!res.ok) {
          return NextResponse.json(
            { success: false, error: data.errors || data.error || "Failed to load catalog" },
            { status: res.status }
          );
        }

        let products = Array.isArray(data.products) ? data.products : [];
        const q = (body.query || "").trim().toLowerCase();
        if (q) {
          products = products.filter((p: { title?: string; product_type?: string }) =>
            `${p.title || ""} ${p.product_type || ""}`.toLowerCase().includes(q)
          );
        }

        const catalog = products.map(
          (p: {
            id: number;
            title: string;
            variants?: Array<{ price?: string }>;
          }) => ({
            id: p.id,
            title: p.title,
            price: p.variants?.[0]?.price || "0.00",
          })
        );

        return NextResponse.json({ success: true, products: catalog });
      }

      case "store_overview": {
        const [shopRes, productsRes, ordersRes] = await Promise.all([
          shopifyAdminRequest("/shop.json", { method: "GET" }),
          shopifyAdminRequest("/products.json?limit=50", { method: "GET" }),
          shopifyAdminRequest("/orders.json?status=any&limit=10", { method: "GET" }),
        ]);

        const shopData = shopRes.ok ? await shopRes.json() : null;
        const productsData = productsRes.ok ? await productsRes.json() : { products: [] };
        const ordersData = ordersRes.ok ? await ordersRes.json() : { orders: [] };

        const products = Array.isArray(productsData.products) ? productsData.products : [];
        const orders = Array.isArray(ordersData.orders) ? ordersData.orders : [];

        const activeCount = products.filter((p: { status?: string }) => p.status === "active").length;
        const draftCount = products.filter((p: { status?: string }) => p.status === "draft").length;

        return NextResponse.json({
          success: true,
          shop: shopData?.shop ?? null,
          productCount: products.length,
          activeCount,
          draftCount,
          recentOrdersCount: orders.length,
          recentOrders: orders.slice(0, 5),
        });
      }

      case "recent_orders": {
        const limit = Math.min(Math.max(Number(body.limit) || 10, 1), 25);
        const res = await shopifyAdminRequest(`/orders.json?status=any&limit=${limit}`, {
          method: "GET",
        });
        const data = await res.json();
        if (!res.ok) {
          return NextResponse.json(
            { success: false, error: data.errors || data.error || "Failed to fetch orders" },
            { status: res.status }
          );
        }
        return NextResponse.json({
          success: true,
          orders: Array.isArray(data.orders) ? data.orders : [],
        });
      }

      case "list_products": {
        const limit = Math.min(Math.max(Number(body.limit) || 25, 1), 50);
        const res = await shopifyAdminRequest(`/products.json?limit=${limit}`, { method: "GET" });
        const data = await res.json();
        if (!res.ok) {
          return NextResponse.json(
            { success: false, error: data.errors || data.error || "Failed to fetch products" },
            { status: res.status }
          );
        }

        let products = Array.isArray(data.products) ? data.products : [];
        const q = (body.query || "").trim().toLowerCase();
        if (q) {
          products = products.filter(
            (p: { id?: number | string; title?: string; product_type?: string; status?: string }) =>
              String(p.id || "").includes(q) ||
              (p.title || "").toLowerCase().includes(q) ||
              (p.product_type || "").toLowerCase().includes(q) ||
              (p.status || "").toLowerCase().includes(q)
          );
        }

        return NextResponse.json({ success: true, products });
      }

      case "get_product": {
        const id = String(body.productId || "").trim();
        if (!id) {
          return NextResponse.json({ success: false, error: "Product ID is required" }, { status: 400 });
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
          return NextResponse.json(
            { success: false, error: "Product ID is required" },
            { status: 400 }
          );
        }

        const currentRes = await shopifyAdminRequest(`/products/${id}.json`, {
          method: "GET",
        });
        const currentData = await currentRes.json();
        if (!currentRes.ok || !currentData.product) {
          return NextResponse.json(
            { success: false, error: currentData.errors || "Product not found" },
            { status: currentRes.status || 404 }
          );
        }

        const existingProduct = currentData.product;
        const productPayload: Record<string, unknown> = {
          id: Number(id),
        };

        if (body.updates.title !== undefined) productPayload.title = body.updates.title;
        if (body.updates.body_html !== undefined) productPayload.body_html = body.updates.body_html;
        if (body.updates.product_type !== undefined)
          productPayload.product_type = body.updates.product_type;
        if (body.updates.vendor !== undefined) productPayload.vendor = body.updates.vendor;
        if (body.updates.tags !== undefined) productPayload.tags = body.updates.tags;
        if (body.updates.status !== undefined) productPayload.status = body.updates.status;

        const hasPriceUpdate = body.updates.price !== undefined;
        const hasCompareUpdate = body.updates.compare_at_price !== undefined;
        const hasSkuUpdate = body.updates.sku !== undefined;
        const hasBarcodeUpdate = body.updates.barcode !== undefined;
        const hasInventoryUpdate = body.updates.inventory_quantity !== undefined;

        if (
          (hasPriceUpdate ||
            hasCompareUpdate ||
            hasSkuUpdate ||
            hasBarcodeUpdate ||
            hasInventoryUpdate) &&
          Array.isArray(existingProduct.variants)
        ) {
          productPayload.variants = existingProduct.variants.map(
            (v: {
              id: number;
              price: string;
              compare_at_price?: string | null;
              sku?: string | null;
              barcode?: string | null;
              inventory_quantity?: number;
            }) => {
              const nextVariant: Record<string, unknown> = { id: v.id };
              if (hasPriceUpdate) nextVariant.price = String(body.updates.price);
              if (hasCompareUpdate) {
                nextVariant.compare_at_price =
                  body.updates.compare_at_price === "" || body.updates.compare_at_price === null
                    ? null
                    : String(body.updates.compare_at_price);
              }
              if (hasSkuUpdate) nextVariant.sku = body.updates.sku;
              if (hasBarcodeUpdate) nextVariant.barcode = body.updates.barcode;
              if (hasInventoryUpdate) {
                nextVariant.inventory_quantity = Number(body.updates.inventory_quantity);
              }
              return nextVariant;
            }
          );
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

      case "apply_product_discount": {
        const id = String(body.productId || "").trim();
        const percentOff = Number(body.percentOff);

        if (!id || Number.isNaN(percentOff) || percentOff <= 0 || percentOff >= 100) {
          return NextResponse.json(
            {
              success: false,
              error: "Provide a valid product ID and percentage discount between 1 and 99.",
            },
            { status: 400 }
          );
        }

        const currentRes = await shopifyAdminRequest(`/products/${id}.json`, {
          method: "GET",
        });
        const currentData = await currentRes.json();
        const variants = currentData.product?.variants;

        if (!currentRes.ok || !Array.isArray(variants) || variants.length === 0) {
          return NextResponse.json(
            { success: false, error: "Product or variants not found." },
            { status: 404 }
          );
        }

        const multiplier = (100 - percentOff) / 100;
        const updatedVariants = variants.map(
          (v: { id: number; price: string; compare_at_price?: string | null }) => {
            const basePrice = Number(v.compare_at_price || v.price);
            const salePrice = (basePrice * multiplier).toFixed(2);
            return {
              id: v.id,
              compare_at_price: basePrice.toFixed(2),
              price: salePrice,
            };
          }
        );

        const putRes = await shopifyAdminRequest(`/products/${id}.json`, {
          method: "PUT",
          body: JSON.stringify({
            product: {
              id: Number(id),
              variants: updatedVariants,
            },
          }),
        });
        const putData = await putRes.json();

        if (!putRes.ok) {
          return NextResponse.json(
            { success: false, error: putData.errors || "Failed to apply discount." },
            { status: putRes.status }
          );
        }

        return NextResponse.json({
          success: true,
          product: putData.product,
          percentOff,
        });
      }

      case "create_discount_code": {
        const code = String(body.code || "")
          .trim()
          .toUpperCase();
        const percentOff = Number(body.percentOff);

        if (!code || Number.isNaN(percentOff) || percentOff <= 0 || percentOff > 100) {
          return NextResponse.json(
            { success: false, error: "Provide a discount code and percentage (1–100)." },
            { status: 400 }
          );
        }

        const ruleRes = await shopifyAdminRequest("/price_rules.json", {
          method: "POST",
          body: JSON.stringify({
            price_rule: {
              title: body.title || code,
              target_type: "line_item",
              target_selection: "all",
              allocation_method: "across",
              value_type: "percentage",
              value: `-${percentOff}.0`,
              customer_selection: "all",
              starts_at: new Date().toISOString(),
            },
          }),
        });
        const ruleData = await ruleRes.json();

        if (!ruleRes.ok || !ruleData.price_rule?.id) {
          return NextResponse.json(
            {
              success: false,
              error:
                ruleData.errors ||
                ruleData.error ||
                "Failed to create price rule (check write_discounts scope).",
            },
            { status: ruleRes.status || 400 }
          );
        }

        const codeRes = await shopifyAdminRequest(
          `/price_rules/${ruleData.price_rule.id}/discount_codes.json`,
          {
            method: "POST",
            body: JSON.stringify({
              discount_code: { code },
            }),
          }
        );
        const codeData = await codeRes.json();

        if (!codeRes.ok) {
          return NextResponse.json(
            { success: false, error: codeData.errors || "Failed to create discount code." },
            { status: codeRes.status }
          );
        }

        return NextResponse.json({
          success: true,
          discountCode: codeData.discount_code?.code || code,
          percentOff,
        });
      }

      case "delete_product": {
        const id = String(body.productId || "").trim();
        if (!id) {
          return NextResponse.json({ success: false, error: "Product ID is required" }, { status: 400 });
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
              price: lookupData.product.variants?.[0]?.price || "N/A",
            },
            message: `Permanently delete "${lookupData.product.title}" (#${lookupData.product.id})?`,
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

      case "purchase_order": {
        const rawId = String(body.productId || "").trim();
        const query = String(body.productQuery || "").trim().toLowerCase();
        const quantity = Math.max(1, Number(body.quantity) || 1);

        if (!rawId && !query) {
          return NextResponse.json(
            { success: false, error: "Please provide a product name to place an order." },
            { status: 400 }
          );
        }

        let targetProduct: {
          id?: number;
          title?: string;
          status?: string;
          variants?: Array<{ id?: number; title?: string; price?: string }>;
        } | null = null;

        if (rawId) {
          const productRes = await shopifyAdminRequest(`/products/${rawId}.json`, {
            method: "GET",
          });
          const productData = await productRes.json();
          if (productRes.ok && productData.product) {
            targetProduct = productData.product;
          }
        } else {
          const listRes = await shopifyAdminRequest("/products.json?status=active&limit=50", {
            method: "GET",
          });
          const listData = await listRes.json();
          const products = Array.isArray(listData.products) ? listData.products : [];
          const matches = products.filter((p: { title?: string }) =>
            (p.title || "").toLowerCase().includes(query)
          );

          if (matches.length === 0) {
            return NextResponse.json(
              { success: false, error: `No active product matched "${body.productQuery}".` },
              { status: 404 }
            );
          }

          if (matches.length > 1) {
            const optionsList = matches
              .slice(0, 5)
              .map(
                (m: { title?: string; variants?: Array<{ price?: string }> }) =>
                  `• ${m.title} ($${m.variants?.[0]?.price || "0.00"})`
              )
              .join("\n");

            return NextResponse.json({
              success: false,
              error: `Multiple products matched "${body.productQuery}". Please specify the exact name:\n${optionsList}`,
            });
          }

          targetProduct = matches[0];
        }

        const variant = targetProduct?.variants?.[0];
        if (!variant?.id) {
          return NextResponse.json(
            { success: false, error: "No purchasable variant available for this product." },
            { status: 400 }
          );
        }

        const orderRes = await shopifyAdminRequest("/orders.json", {
          method: "POST",
          body: JSON.stringify({
            order: {
              email: body.customerEmail || undefined,
              line_items: [
                {
                  variant_id: variant.id,
                  quantity,
                },
              ],
              financial_status: "pending",
            },
          }),
        });
        const orderData = await orderRes.json();

        if (!orderRes.ok) {
          return NextResponse.json(
            {
              success: false,
              error: orderData.errors || orderData.error || "Could not create order.",
            },
            { status: orderRes.status }
          );
        }

        return NextResponse.json({
          success: true,
          order: {
            id: orderData.order?.id,
            name: orderData.order?.name,
            productTitle: targetProduct?.title,
            quantity,
            total_price: orderData.order?.total_price,
            currency: orderData.order?.currency,
          },
        });
      }

      default:
        return NextResponse.json({ success: false, error: "Unsupported action" }, { status: 400 });
    }
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Assistant server error";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}