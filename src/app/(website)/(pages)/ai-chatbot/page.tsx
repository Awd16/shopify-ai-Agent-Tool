"use client";

import { useEffect, useRef, useState } from "react";
import { isAzibAdmin as isAzibAdmin } from "../../../../lib/auth-role";

interface ShopifyVariant {
  id: number;
  title: string;
  price: string;
  compare_at_price?: string | null;
  sku?: string | null;
  barcode?: string | null;
  inventory_quantity?: number;
}

interface ShopifyProduct {
  id: number;
  title: string;
  body_html?: string;
  product_type?: string;
  vendor?: string;
  tags?: string;
  status?: "active" | "draft" | "archived";
  variants?: ShopifyVariant[];
  price?: string;
}

interface PendingDelete {
  id: number;
  title: string;
  status: string;
  price?: string;
}

interface OrderAlertItem {
  id: string;
  orderNumber: string;
  totalPrice: string;
  currency: string;
  customerName: string;
  itemsSummary: string;
  createdAt: string;
}

interface ChatMessage {
  id: string;
  role: "assistant" | "user";
  text: string;
  products?: ShopifyProduct[];
  catalogProducts?: ShopifyProduct[];
  pendingDelete?: PendingDelete;
}

const ADMIN_QUICK_PROMPTS = [
  { label: "Store summary", command: "store overview" },
  { label: "Recent orders", command: "recent orders" },
  { label: "All products", command: "list products" },
  { label: "Draft items", command: "search draft" },
];

export default function ChatPage() {
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [currentUser, setCurrentUser] = useState<{ name?: string; email?: string } | null>(null);

  const STORE_DOMAIN =
    process.env.NEXT_PUBLIC_SHOPIFY_STORE_DOMAIN ||
    "brotherhood-f5g25mtk.myshopify.com";

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  // Customer order form state
  const [orderProductName, setOrderProductName] = useState("");
  const [orderQuantity, setOrderQuantity] = useState("1");
  const [orderEmail, setOrderEmail] = useState("");

  // Push notification state (admin only)
  const [pushEnabled, setPushEnabled] = useState(false);
  const [latestAlert, setLatestAlert] = useState<OrderAlertItem | null>(null);
  const seenAlertIdsRef = useRef<Set<string>>(new Set());
  const lastPollRef = useRef<string>("");

  // Broad Product Edit state (admin only)
  const [editingProduct, setEditingProduct] = useState<ShopifyProduct | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editPrice, setEditPrice] = useState("");
  const [editCompareAtPrice, setEditCompareAtPrice] = useState("");
  const [editDiscountPercent, setEditDiscountPercent] = useState("");
  const [editSku, setEditSku] = useState("");
  const [editBarcode, setEditBarcode] = useState("");
  const [editInventory, setEditInventory] = useState("");
  const [editProductType, setEditProductType] = useState("");
  const [editVendor, setEditVendor] = useState("");
  const [editTags, setEditTags] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editStatus, setEditStatus] = useState<"active" | "draft" | "archived">("active");

  const bottomRef = useRef<HTMLDivElement | null>(null);

  // Resolve logged-in user & role from localStorage
  useEffect(() => {
    const loggedIn = localStorage.getItem("isLoggedIn") === "true";
    let parsedUser: { name?: string; email?: string } | null = null;

    if (loggedIn) {
      try {
        const raw = localStorage.getItem("user");
        if (raw) parsedUser = JSON.parse(raw);
      } catch {
        parsedUser = null;
      }
    }

    const adminFlag = loggedIn && isAzibAdmin(parsedUser);
    setCurrentUser(parsedUser);
    setIsAdmin(adminFlag);
    if (parsedUser?.email) setOrderEmail(parsedUser.email);

    setMessages([
      {
        id: "welcome",
        role: "assistant",
        text: adminFlag
          ? `Welcome back, ${parsedUser?.name || "Azib Butt"}. Ask me anything about your store, edit product details or discounts, or check live orders.`
          : "Browse the catalog or type a product name (e.g., `order Classic Hoodie qty 2`) to place an order.",
      },
    ]);
    setAuthReady(true);
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  // Load customer catalog automatically for non-admins
  useEffect(() => {
    if (!authReady || isAdmin) return;
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/assistant", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: "catalog_products",
            role: "customer",
            userEmail: currentUser?.email || "",
            userName: currentUser?.name || "",
            limit: 20,
          }),
        });
        const data = await res.json();
        if (active && data.success && Array.isArray(data.products) && data.products.length > 0) {
          setMessages((prev) => [
            ...prev,
            {
              id: "initial-catalog",
              role: "assistant",
              text: "Available products:",
              catalogProducts: data.products,
            },
          ]);
        }
      } catch {
        // Ignore initial catalog error
      }
    })();
    return () => {
      active = false;
    };
  }, [authReady, isAdmin, currentUser]);

  // Poll live order alerts for Azib Butt (Admin) only
  useEffect(() => {
    if (!authReady || !isAdmin) return;
    if (!lastPollRef.current) {
      lastPollRef.current = new Date().toISOString();
    }

    const timer = setInterval(async () => {
      try {
        const res = await fetch(
          `/api/webhooks/orders?since=${encodeURIComponent(lastPollRef.current)}`
        );
        if (!res.ok) return;
        const data = await res.json();
        const alerts: OrderAlertItem[] = Array.isArray(data.alerts) ? data.alerts : [];
        if (alerts.length === 0) return;

        lastPollRef.current = new Date().toISOString();

        for (const alert of alerts) {
          if (seenAlertIdsRef.current.has(alert.id)) continue;
          seenAlertIdsRef.current.add(alert.id);
          setLatestAlert(alert);

          const alertText = `New Order ${alert.orderNumber} • ${alert.currency} ${alert.totalPrice}\nCustomer: ${alert.customerName}\nItems: ${alert.itemsSummary}`;
          setMessages((prev) => [
            ...prev,
            {
              id: `alert-${alert.id}`,
              role: "assistant",
              text: alertText,
            },
          ]);

          if (
            typeof window !== "undefined" &&
            "Notification" in window &&
            Notification.permission === "granted"
          ) {
            new Notification(`New Order ${alert.orderNumber}`, {
              body: `${alert.customerName} ordered ${alert.itemsSummary} (${alert.currency} ${alert.totalPrice})`,
            });
          }
        }
      } catch {
        // Ignore transient polling errors
      }
    }, 12000);

    return () => clearInterval(timer);
  }, [authReady, isAdmin]);

  async function enablePushNotifications() {
    if (!isAdmin) return;
    if (typeof window === "undefined" || !("Notification" in window)) {
      appendMessage({
        role: "assistant",
        text: "Browser push notifications are not supported in this browser.",
      });
      return;
    }

    const permission = await Notification.requestPermission();
    if (permission === "granted") {
      setPushEnabled(true);
      appendMessage({
        role: "assistant",
        text: "Push notifications enabled for new store orders.",
      });
    } else {
      appendMessage({
        role: "assistant",
        text: "Notification permission was not granted. In-app alerts remain active.",
      });
    }
  }

  function appendMessage(msg: Omit<ChatMessage, "id">) {
    setMessages((prev) => [
      ...prev,
      { ...msg, id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}` },
    ]);
  }

  async function callAssistantApi(payload: Record<string, unknown>) {
    const res = await fetch("/api/assistant", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...payload,
        role: isAdmin ? "admin" : "customer",
        userEmail: currentUser?.email || "",
        userName: currentUser?.name || "",
      }),
    });
    return res.json();
  }

  async function submitPurchaseOrderByName(
    productQuery: string,
    quantity = 1,
    customerEmail?: string
  ) {
    if (!productQuery.trim() || loading) return;
    setLoading(true);
    try {
      const data = await callAssistantApi({
        type: "purchase_order",
        productQuery: productQuery.trim(),
        quantity: Math.max(1, Number(quantity) || 1),
        customerEmail: customerEmail?.trim() || currentUser?.email || undefined,
      });

      if (!data.success) {
        appendMessage({
          role: "assistant",
          text: data.error || "Order could not be placed.",
        });
      } else {
        appendMessage({
          role: "assistant",
          text: `Order confirmed for ${data.order?.productTitle || productQuery} ×${
            data.order?.quantity || quantity
          }! (${data.order?.name || `#${data.order?.id}`}) — Total: ${
            data.order?.currency || "USD"
          } ${data.order?.total_price || "0.00"}`,
        });
        setOrderProductName("");
        setOrderQuantity("1");
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleShowCustomerCatalog(query = "") {
    if (loading) return;
    setLoading(true);
    try {
      const data = await callAssistantApi({
        type: "catalog_products",
        query,
        limit: 20,
      });
      if (!data.success) {
        appendMessage({ role: "assistant", text: data.error || "Couldn't load catalog." });
        return;
      }
      const list: ShopifyProduct[] = data.products || [];
      if (list.length === 0) {
        appendMessage({
          role: "assistant",
          text: query ? `No products matched "${query}".` : "No active products available.",
        });
      } else {
        appendMessage({
          role: "assistant",
          text: query ? `Matching products for "${query}":` : "Available products:",
          catalogProducts: list,
        });
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleCommand(rawText: string) {
    const text = rawText.trim();
    if (!text || loading) return;

    appendMessage({ role: "user", text });
    setInput("");

    // Anyone other than Azib Butt can ONLY view catalog and place orders
    if (!isAdmin) {
      const lower = text.toLowerCase();
      if (lower === "catalog" || lower === "products" || lower === "menu") {
        await handleShowCustomerCatalog("");
        return;
      }

      const qtyMatch = text.match(/^(?:buy|order|purchase)\s+(.+?)\s+(?:qty|x)\s*(\d+)$/i);
      const simpleMatch = text.match(/^(?:buy|order|purchase)\s+(.+)$/i);

      if (qtyMatch) {
        await submitPurchaseOrderByName(qtyMatch[1], Number(qtyMatch[2] || 1));
      } else if (simpleMatch) {
        await submitPurchaseOrderByName(simpleMatch[1], 1);
      } else {
        await handleShowCustomerCatalog(text);
      }
      return;
    }

    setLoading(true);
    try {
      const lower = text.toLowerCase();

      const codeMatch = text.match(/^create\s+code\s+([a-z0-9_-]+)\s+(?:for\s+)?([0-9]+)%?$/i);
      if (codeMatch) {
        const [, code, pct] = codeMatch;
        const data = await callAssistantApi({
          type: "create_discount_code",
          code,
          percentOff: Number(pct),
        });
        appendMessage({
          role: "assistant",
          text: data.success
            ? `Created discount code ${data.discountCode} for ${data.percentOff}% off.`
            : `Couldn't create discount code: ${data.error}`,
        });
        return;
      }

      const prodDiscountMatch = text.match(/^discount\s+(?:product\s+)?(\d+)\s+(?:by\s+)?([0-9]+)%?$/i);
      if (prodDiscountMatch) {
        const [, productId, pct] = prodDiscountMatch;
        const data = await callAssistantApi({
          type: "apply_product_discount",
          productId,
          percentOff: Number(pct),
        });
        if (!data.success) {
          appendMessage({ role: "assistant", text: `Discount failed: ${data.error}` });
        } else {
          const v = data.product?.variants?.[0];
          appendMessage({
            role: "assistant",
            text: `Applied ${pct}% off "${data.product.title}" — Now $${v?.price} (was $${v?.compare_at_price}).`,
            products: [data.product],
          });
        }
        return;
      }

      if (
        lower === "store" ||
        lower.includes("store overview") ||
        lower.includes("store summary") ||
        lower.includes("store info") ||
        lower.includes("shop info")
      ) {
        const data = await callAssistantApi({ type: "store_overview" });
        if (!data.success) {
          appendMessage({ role: "assistant", text: `Couldn't load store summary: ${data.error}` });
        } else {
          const shopName = data.shop?.name || STORE_DOMAIN;
          const currency = data.shop?.currency || "USD";
          appendMessage({
            role: "assistant",
            text: `${shopName} • ${data.productCount} products (${data.activeCount} active, ${data.draftCount} draft) • ${data.recentOrdersCount} recent orders (${currency})`,
          });
        }
        return;
      }

      if (lower.includes("order")) {
        const data = await callAssistantApi({ type: "recent_orders", limit: 5 });
        if (!data.success) {
          appendMessage({ role: "assistant", text: `Couldn't load orders: ${data.error}` });
          return;
        }
        const orders = Array.isArray(data.orders) ? data.orders : [];
        if (orders.length === 0) {
          appendMessage({ role: "assistant", text: "No orders found yet." });
          return;
        }
        const formatted = orders
          .map(
            (o: {
              name?: string;
              total_price?: string;
              currency?: string;
              financial_status?: string;
              line_items?: Array<{ title?: string; quantity?: number }>;
            }) => {
              const items = (o.line_items || [])
                .map((i) => `${i.title || "Item"} ×${i.quantity || 1}`)
                .join(", ");
              return `• ${o.name || "Order"} — ${o.currency || "USD"} ${o.total_price || "0.00"} (${o.financial_status || "pending"})\n  ${items}`;
            }
          )
          .join("\n\n");
        appendMessage({ role: "assistant", text: `Recent orders:\n\n${formatted}` });
        return;
      }

      const deleteMatch = text.match(/^delete\s+(?:product\s+)?(\d+)$/i);
      if (deleteMatch) {
        const productId = deleteMatch[1];
        const data = await callAssistantApi({
          type: "delete_product",
          productId,
          confirmed: false,
        });
        if (data.requiresConfirmation && data.product) {
          appendMessage({
            role: "assistant",
            text: `Permanently delete "${data.product.title}" (#${data.product.id})?`,
            pendingDelete: data.product,
          });
        } else {
          appendMessage({ role: "assistant", text: data.error || `Couldn't find product #${productId}.` });
        }
        return;
      }

      const updatePriceMatch = text.match(
        /^update\s+(?:product\s+)?(\d+)\s+price\s+(?:to\s+)?\$?([0-9]+(?:\.[0-9]{1,2})?)$/i
      );
      if (updatePriceMatch) {
        const [, productId, price] = updatePriceMatch;
        const data = await callAssistantApi({
          type: "update_product",
          productId,
          updates: { price },
        });
        if (!data.success) {
          appendMessage({ role: "assistant", text: `Update failed: ${data.error}` });
        } else {
          appendMessage({
            role: "assistant",
            text: `Updated "${data.product.title}" price to $${price}.`,
            products: [data.product],
          });
        }
        return;
      }

      const updateStatusMatch = text.match(
        /^update\s+(?:product\s+)?(\d+)\s+status\s+(?:to\s+)?(active|draft|archived)$/i
      );
      if (updateStatusMatch) {
        const [, productId, statusRaw] = updateStatusMatch;
        const status = statusRaw.toLowerCase() as "active" | "draft" | "archived";
        const data = await callAssistantApi({
          type: "update_product",
          productId,
          updates: { status },
        });
        if (!data.success) {
          appendMessage({ role: "assistant", text: `Update failed: ${data.error}` });
        } else {
          appendMessage({
            role: "assistant",
            text: `Marked "${data.product.title}" as ${status}.`,
            products: [data.product],
          });
        }
        return;
      }

      const updateTitleMatch = text.match(
        /^update\s+(?:product\s+)?(\d+)\s+title\s+(?:to\s+)?(.+)$/i
      );
      if (updateTitleMatch) {
        const [, productId, title] = updateTitleMatch;
        const data = await callAssistantApi({
          type: "update_product",
          productId,
          updates: { title: title.trim() },
        });
        if (!data.success) {
          appendMessage({ role: "assistant", text: `Update failed: ${data.error}` });
        } else {
          appendMessage({
            role: "assistant",
            text: `Renamed product to "${data.product.title}".`,
            products: [data.product],
          });
        }
        return;
      }

      const inspectMatch = text.match(/^(?:inspect|get|show)\s+(?:product\s+)?(\d+)$/i);
      if (inspectMatch) {
        const productId = inspectMatch[1];
        const data = await callAssistantApi({ type: "get_product", productId });
        if (!data.success) {
          appendMessage({ role: "assistant", text: `Lookup failed: ${data.error}` });
        } else {
          const p: ShopifyProduct = data.product;
          const variantSummary = (p.variants || [])
            .map((v) => `• ${v.title}: $${v.price} (${v.inventory_quantity ?? "n/a"} in stock)`)
            .join("\n");
          appendMessage({
            role: "assistant",
            text: `${p.title} • ${p.status}\n${variantSummary || "Default variant"}`,
            products: [p],
          });
        }
        return;
      }

      const searchMatch = text.match(/^(?:search|find)\s+(.+)$/i);
      const query = searchMatch
        ? searchMatch[1]
        : lower === "list products" ||
          lower === "products" ||
          lower === "catalog" ||
          lower === "all products"
        ? ""
        : text;

      const data = await callAssistantApi({
        type: "list_products",
        query,
        limit: 25,
      });

      if (!data.success) {
        appendMessage({ role: "assistant", text: `Couldn't fetch products: ${data.error}` });
        return;
      }

      const products: ShopifyProduct[] = data.products || [];
      if (products.length === 0) {
        appendMessage({
          role: "assistant",
          text: query ? `No products found for "${query}".` : "No products found in your store.",
        });
      } else {
        appendMessage({
          role: "assistant",
          text: query
            ? `Found ${products.length} match${products.length === 1 ? "" : "es"} for "${query}":`
            : `${products.length} product${products.length === 1 ? "" : "s"} in your store:`,
          products,
        });
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Something went wrong";
      appendMessage({ role: "assistant", text: msg });
    } finally {
      setLoading(false);
    }
  }

  async function confirmDeleteProduct(product: PendingDelete) {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const data = await callAssistantApi({
        type: "delete_product",
        productId: product.id,
        confirmed: true,
      });
      if (!data.success) {
        appendMessage({ role: "assistant", text: `Delete failed: ${data.error}` });
      } else {
        appendMessage({ role: "assistant", text: `Deleted "${data.title}".` });
      }
    } finally {
      setLoading(false);
    }
  }

  function openBroadEdit(product: ShopifyProduct) {
    if (!isAdmin) return;
    const firstVariant = product.variants?.[0];
    setEditingProduct(product);
    setEditTitle(product.title || "");
    setEditPrice(firstVariant?.price || "");
    setEditCompareAtPrice(firstVariant?.compare_at_price || "");
    setEditDiscountPercent("");
    setEditSku(firstVariant?.sku || "");
    setEditBarcode(firstVariant?.barcode || "");
    setEditInventory(
      firstVariant?.inventory_quantity !== undefined ? String(firstVariant.inventory_quantity) : ""
    );
    setEditProductType(product.product_type || "");
    setEditVendor(product.vendor || "");
    setEditTags(product.tags || "");
    setEditDescription((product.body_html || "").replace(/<[^>]+>/g, ""));
    setEditStatus(product.status || "active");
  }

  async function saveBroadEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!isAdmin || !editingProduct) return;

    setLoading(true);
    try {
      const pct = Number(editDiscountPercent);
      let computedPrice = editPrice.trim() || undefined;
      let computedCompareAt: string | null | undefined =
        editCompareAtPrice.trim() !== "" ? editCompareAtPrice.trim() : null;

      if (editDiscountPercent.trim() !== "" && !Number.isNaN(pct) && pct > 0 && pct < 100) {
        const base = Number(editCompareAtPrice || editPrice);
        if (!Number.isNaN(base) && base > 0) {
          computedCompareAt = base.toFixed(2);
          computedPrice = (base * ((100 - pct) / 100)).toFixed(2);
        }
      }

      const data = await callAssistantApi({
        type: "update_product",
        productId: editingProduct.id,
        updates: {
          title: editTitle.trim(),
          price: computedPrice,
          compare_at_price: computedCompareAt,
          sku: editSku.trim(),
          barcode: editBarcode.trim(),
          inventory_quantity:
            editInventory.trim() !== "" ? Number(editInventory.trim()) : undefined,
          product_type: editProductType.trim(),
          vendor: editVendor.trim(),
          tags: editTags.trim(),
          body_html: editDescription.trim() ? `<p>${editDescription.trim()}</p>` : "",
          status: editStatus,
        },
      });
      if (!data.success) {
        appendMessage({ role: "assistant", text: `Update failed: ${data.error}` });
      } else {
        const v = data.product?.variants?.[0];
        appendMessage({
          role: "assistant",
          text: `Saved "${data.product.title}" — Price: $${v?.price || computedPrice}${
            v?.compare_at_price ? ` (was $${v.compare_at_price})` : ""
          } • Status: ${data.product.status}`,
          products: [data.product],
        });
        setEditingProduct(null);
      }
    } finally {
      setLoading(false);
    }
  }

  if (!authReady) {
    return (
      <div className="min-h-[calc(100vh-110px)] bg-[#070b0a] text-zinc-400 flex items-center justify-center text-sm">
        Loading workspace...
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-110px)] bg-[#070b0a] text-zinc-100 px-4 py-8">
      <div className="max-w-4xl mx-auto flex flex-col gap-5">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-medium text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-full mb-2">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              {STORE_DOMAIN} • {isAdmin ? "Admin (Azib Butt)" : "Customer Order"}
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-white">
              {isAdmin ? "Store AI Assistant" : "Order & Catalog"}
            </h1>
          </div>

          {!isAdmin ? (
            <button
              type="button"
              onClick={() => handleShowCustomerCatalog("")}
              disabled={loading}
              className="px-3 py-1.5 rounded-full text-xs font-medium bg-[#0f1715] hover:bg-emerald-500/15 text-emerald-300 border border-zinc-800 hover:border-emerald-500/40 transition disabled:opacity-50"
            >
              Show Catalog
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={enablePushNotifications}
                className={`px-3 py-1.5 rounded-full text-xs font-medium border transition ${
                  pushEnabled
                    ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/40"
                    : "bg-[#0f1715] text-zinc-300 border-zinc-800 hover:border-emerald-500/40"
                }`}
              >
                {pushEnabled ? "Push Alerts On" : "Enable Push"}
              </button>
              {ADMIN_QUICK_PROMPTS.map((item) => (
                <button
                  key={item.command}
                  type="button"
                  disabled={loading}
                  onClick={() => handleCommand(item.command)}
                  className="px-3 py-1.5 rounded-full text-xs font-medium bg-[#0f1715] hover:bg-emerald-500/15 text-zinc-300 hover:text-emerald-300 border border-zinc-800 hover:border-emerald-500/40 transition disabled:opacity-50"
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Non-Admin Purchase Form */}
        {!isAdmin && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitPurchaseOrderByName(
                orderProductName,
                Number(orderQuantity || 1),
                orderEmail
              );
            }}
            className="rounded-2xl border border-emerald-500/30 bg-[#0d1412] p-4 space-y-3"
          >
            <div className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
              Place an Order
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
              <input
                type="text"
                value={orderProductName}
                onChange={(e) => setOrderProductName(e.target.value)}
                placeholder="Product name (e.g. Classic Hoodie)"
                className="rounded-xl bg-[#070b0a] border border-zinc-800 px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
                required
              />
              <input
                type="number"
                min={1}
                value={orderQuantity}
                onChange={(e) => setOrderQuantity(e.target.value)}
                placeholder="Qty"
                className="rounded-xl bg-[#070b0a] border border-zinc-800 px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
                required
              />
              <input
                type="email"
                value={orderEmail}
                onChange={(e) => setOrderEmail(e.target.value)}
                placeholder="Email (optional)"
                className="rounded-xl bg-[#070b0a] border border-zinc-800 px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
              />
              <button
                type="submit"
                disabled={loading}
                className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold text-xs transition disabled:opacity-50"
              >
                {loading ? "Ordering..." : "Place Order"}
              </button>
            </div>
          </form>
        )}

        {/* Live Order Push Banner (Admin only) */}
        {isAdmin && latestAlert && (
          <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/25 px-4 py-2.5 flex items-center justify-between gap-3 text-xs">
            <span className="text-emerald-200">
              <strong>New Order {latestAlert.orderNumber}</strong> from{" "}
              {latestAlert.customerName} — {latestAlert.currency} {latestAlert.totalPrice}
            </span>
            <button
              type="button"
              onClick={() => setLatestAlert(null)}
              className="text-zinc-400 hover:text-white"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Chat Container */}
        <div className="rounded-2xl border border-zinc-800/80 bg-[#0c1210] p-4 sm:p-5 h-[480px] overflow-y-auto space-y-4">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex flex-col ${
                m.role === "user" ? "items-end" : "items-start"
              }`}
            >
              <div
                className={`max-w-[85%] sm:max-w-xl rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-line ${
                  m.role === "user"
                    ? "bg-emerald-500 text-zinc-950 font-medium"
                    : "bg-[#141d1a] text-zinc-100 border border-zinc-800/70"
                }`}
              >
                {m.text}
              </div>

              {/* Customer Catalog Cards */}
              {!isAdmin && m.catalogProducts && m.catalogProducts.length > 0 && (
                <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full max-w-2xl">
                  {m.catalogProducts.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-xl border border-zinc-800 bg-[#090e0c] p-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-sm text-white truncate">
                          {item.title}
                        </p>
                        <p className="text-xs text-emerald-400 mt-0.5">
                          ${item.price || item.variants?.[0]?.price || "0.00"}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={loading}
                        onClick={() => submitPurchaseOrderByName(item.title, 1)}
                        className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-semibold shrink-0 transition disabled:opacity-50"
                      >
                        Order
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Admin Product Management Cards */}
              {isAdmin && m.products && m.products.length > 0 && (
                <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full max-w-2xl">
                  {m.products.map((p: ShopifyProduct) => {
                    const isEditing = editingProduct?.id === p.id;
                    const firstVariant = p.variants?.[0];

                    if (isEditing) {
                      return (
                        <form
                          key={p.id}
                          onSubmit={saveBroadEdit}
                          className="rounded-xl border border-emerald-500/50 bg-[#0d1613] p-3.5 space-y-3 sm:col-span-2"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                              Edit Product • #{p.id}
                            </span>
                            <button
                              type="button"
                              onClick={() => setEditingProduct(null)}
                              className="text-xs text-zinc-400 hover:text-white"
                            >
                              Cancel
                            </button>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                            <div>
                              <label className="block text-[11px] text-zinc-400 mb-1">
                                Title
                              </label>
                              <input
                                type="text"
                                value={editTitle}
                                onChange={(e) => setEditTitle(e.target.value)}
                                className="w-full rounded-lg bg-[#070b0a] border border-zinc-700 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                                required
                              />
                            </div>

                            <div>
                              <label className="block text-[11px] text-zinc-400 mb-1">
                                Sale Price ($)
                              </label>
                              <input
                                type="text"
                                value={editPrice}
                                onChange={(e) => setEditPrice(e.target.value)}
                                className="w-full rounded-lg bg-[#070b0a] border border-zinc-700 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                              />
                            </div>

                            <div>
                              <label className="block text-[11px] text-zinc-400 mb-1">
                                Compare-at Price ($)
                              </label>
                              <input
                                type="text"
                                value={editCompareAtPrice}
                                onChange={(e) => setEditCompareAtPrice(e.target.value)}
                                placeholder="Original price"
                                className="w-full rounded-lg bg-[#070b0a] border border-zinc-700 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                              />
                            </div>

                            <div>
                              <label className="block text-[11px] text-zinc-400 mb-1">
                                Discount % Off
                              </label>
                              <input
                                type="number"
                                min={1}
                                max={99}
                                value={editDiscountPercent}
                                onChange={(e) => setEditDiscountPercent(e.target.value)}
                                placeholder="e.g. 15"
                                className="w-full rounded-lg bg-[#070b0a] border border-zinc-700 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                              />
                            </div>

                            <div>
                              <label className="block text-[11px] text-zinc-400 mb-1">
                                Status
                              </label>
                              <select
                                value={editStatus}
                                onChange={(e) =>
                                  setEditStatus(
                                    e.target.value as "active" | "draft" | "archived"
                                  )
                                }
                                className="w-full rounded-lg bg-[#070b0a] border border-zinc-700 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                              >
                                <option value="active">Active</option>
                                <option value="draft">Draft</option>
                                <option value="archived">Archived</option>
                              </select>
                            </div>

                            <div>
                              <label className="block text-[11px] text-zinc-400 mb-1">
                                Stock Quantity
                              </label>
                              <input
                                type="number"
                                value={editInventory}
                                onChange={(e) => setEditInventory(e.target.value)}
                                className="w-full rounded-lg bg-[#070b0a] border border-zinc-700 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                              />
                            </div>

                            <div>
                              <label className="block text-[11px] text-zinc-400 mb-1">
                                Product Type
                              </label>
                              <input
                                type="text"
                                value={editProductType}
                                onChange={(e) => setEditProductType(e.target.value)}
                                className="w-full rounded-lg bg-[#070b0a] border border-zinc-700 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                              />
                            </div>

                            <div>
                              <label className="block text-[11px] text-zinc-400 mb-1">
                                Vendor
                              </label>
                              <input
                                type="text"
                                value={editVendor}
                                onChange={(e) => setEditVendor(e.target.value)}
                                className="w-full rounded-lg bg-[#070b0a] border border-zinc-700 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                              />
                            </div>

                            <div>
                              <label className="block text-[11px] text-zinc-400 mb-1">
                                Tags
                              </label>
                              <input
                                type="text"
                                value={editTags}
                                onChange={(e) => setEditTags(e.target.value)}
                                placeholder="tag1, tag2"
                                className="w-full rounded-lg bg-[#070b0a] border border-zinc-700 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                              />
                            </div>

                            <div>
                              <label className="block text-[11px] text-zinc-400 mb-1">
                                SKU
                              </label>
                              <input
                                type="text"
                                value={editSku}
                                onChange={(e) => setEditSku(e.target.value)}
                                className="w-full rounded-lg bg-[#070b0a] border border-zinc-700 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                              />
                            </div>

                            <div className="sm:col-span-2">
                              <label className="block text-[11px] text-zinc-400 mb-1">
                                Barcode
                              </label>
                              <input
                                type="text"
                                value={editBarcode}
                                onChange={(e) => setEditBarcode(e.target.value)}
                                className="w-full rounded-lg bg-[#070b0a] border border-zinc-700 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                              />
                            </div>
                          </div>

                          <div>
                            <label className="block text-[11px] text-zinc-400 mb-1">
                              Description
                            </label>
                            <textarea
                              rows={3}
                              value={editDescription}
                              onChange={(e) => setEditDescription(e.target.value)}
                              className="w-full rounded-lg bg-[#070b0a] border border-zinc-700 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                            />
                          </div>

                          <div className="flex justify-end gap-2">
                            <button
                              type="submit"
                              disabled={loading}
                              className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold text-xs transition disabled:opacity-50"
                            >
                              {loading ? "Saving..." : "Save Changes"}
                            </button>
                          </div>
                        </form>
                      );
                    }

                    return (
                      <div
                        key={p.id}
                        className="rounded-xl border border-zinc-800 bg-[#090e0c] p-3 flex flex-col justify-between gap-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-medium text-sm text-white truncate">
                              {p.title}
                            </p>
                            <p className="text-xs text-zinc-400 mt-0.5">
                              ${firstVariant?.price || "0.00"}
                              {firstVariant?.compare_at_price
                                ? ` (was $${firstVariant.compare_at_price})`
                                : ""}{" "}
                              • #{p.id}
                            </p>
                          </div>
                          <span
                            className={`text-[11px] px-2 py-0.5 rounded-full capitalize shrink-0 ${
                              p.status === "active"
                                ? "bg-emerald-500/15 text-emerald-300"
                                : "bg-zinc-800 text-zinc-300"
                            }`}
                          >
                            {p.status}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-zinc-800/70">
                          <button
                            type="button"
                            onClick={() => handleCommand(`inspect ${p.id}`)}
                            className="px-2.5 py-1 rounded-lg bg-zinc-800/80 hover:bg-zinc-700 text-xs text-zinc-200 transition"
                          >
                            Details
                          </button>
                          <button
                            type="button"
                            onClick={() => openBroadEdit(p)}
                            className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-xs text-emerald-300 font-medium transition"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCommand(`delete ${p.id}`)}
                            className="px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-xs text-rose-300 font-medium ml-auto transition"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {isAdmin && m.pendingDelete && (
                <div className="mt-2.5 rounded-xl border border-rose-500/30 bg-rose-950/25 p-3 max-w-sm space-y-2.5">
                  <p className="text-xs text-rose-200">
                    This will permanently remove{" "}
                    <span className="font-semibold">{m.pendingDelete.title}</span>{" "}
                    from Shopify.
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => confirmDeleteProduct(m.pendingDelete!)}
                      className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white transition disabled:opacity-50"
                    >
                      Delete
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        appendMessage({
                          role: "assistant",
                          text: "Cancelled.",
                        })
                      }
                      className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs text-zinc-200 transition"
                    >
                      Keep
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}

          {loading && (
            <div className="inline-flex items-center gap-2 text-xs text-emerald-400">
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-ping" />
              Working...
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleCommand(input);
          }}
          className="flex items-center gap-2 rounded-2xl border border-zinc-800 bg-[#0c1210] p-2 focus-within:border-emerald-500/60 transition"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              isAdmin
                ? "Message your store assistant (e.g. discount 123 by 20%, create code SAVE15 for 15%)..."
                : "Search catalog or type: order <product name> qty <number>"
            }
            className="flex-1 bg-transparent px-3 py-2 text-sm text-white placeholder:text-zinc-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold text-sm transition disabled:opacity-40"
          >
            Send
          </button>
        </form>
      </div>
    </div>
  );
}