"use client";

import React, { useEffect, useRef, useState } from "react";

interface OrderConfirmation {
  orderNumber?: string | number;
  orderId?: string | number;
  title: string;
  quantity?: number;
  total?: string;
  checkoutUrl?: string;
  createdAt?: string;
}

interface OwnerSaleAlert {
  id?: string;
  orderNumber?: string | number;
  productTitle: string;
  quantity?: number;
  total?: string;
  customerEmail?: string;
  createdAt?: string;
}

interface ShopifyVariant {
  id: number | string;
  title?: string;
  price?: string;
  compare_at_price?: string | null;
  inventory_quantity?: number;
}

interface ShopifyProduct {
  id: number | string;
  title: string;
  body_html?: string;
  product_type?: string;
  vendor?: string;
  tags?: string;
  status?: "active" | "draft" | "archived" | string;
  variants?: ShopifyVariant[];
}

interface ShopifyOrderSummary {
  id?: number | string;
  name?: string;
  order_number?: number | string;
  email?: string;
  total_price?: string;
  currency?: string;
  financial_status?: string;
  line_items?: Array<{ title?: string; quantity?: number }>;
}

interface PendingDelete {
  id: number | string;
  title: string;
}

interface ChatMessage {
  id: string;
  role: "assistant" | "user";
  text: string;
  products?: ShopifyProduct[];
  orders?: ShopifyOrderSummary[];
  order?: OrderConfirmation;
}

const OWNER_SALES_QUEUE_KEY = "obsidian_owner_sales_queue";

const INITIAL_MESSAGES: ChatMessage[] = [
  {
    id: "welcome",
    role: "assistant",
    text: "Welcome! Use the quick actions below or type a command like 'store overview', 'list products', 'recent orders', 'discount 123456 by 20%', or 'order Shoes qty 1'.",
  },
];

const QUICK_ACTIONS = [
  { label: "Store summary", type: "store_overview", prompt: "store overview" },
  { label: "All products", type: "list_products", prompt: "list products" },
  { label: "Recent orders", type: "recent_orders", prompt: "recent orders" },
  { label: "Draft items", type: "list_products", prompt: "search draft", query: "draft" },
];

function getChatStorageKey(isAdmin: boolean, email?: string | null) {
  const cleanEmail = (email || "").trim().toLowerCase();
  if (isAdmin) {
    return `obsidian_chat_admin_${cleanEmail || "azibbutt94@gmail.com"}`;
  }
  return `obsidian_chat_customer_${cleanEmail || "guest"}`;
}

function getPushStorageKey(isAdmin: boolean, email?: string | null) {
  const cleanEmail = (email || "").trim().toLowerCase();
  return `obsidian_push_${isAdmin ? "admin" : "customer"}_${cleanEmail || "azibbutt94@gmail.com"}`;
}

function readAuthFromStorage(): { isAdmin: boolean; email: string | null } {
  if (typeof window === "undefined") {
    return { isAdmin: false, email: null };
  }

  const isLoggedIn =
    window.localStorage.getItem("is_logged_in") === "true" ||
    window.localStorage.getItem("isLoggedIn") === "true";

  if (!isLoggedIn) {
    return { isAdmin: false, email: null };
  }

  try {
    const rawUser =
      window.localStorage.getItem("user") ||
      window.localStorage.getItem("authUser") ||
      window.localStorage.getItem("currentUser");

    if (rawUser) {
      const parsed = JSON.parse(rawUser);
      const email =
        typeof parsed === "string"
          ? parsed
          : parsed?.email || parsed?.user?.email || null;
      const role =
        typeof parsed === "object" && parsed !== null
          ? String(parsed?.role || "").toLowerCase()
          : "";
      const isAdmin =
        role === "admin" ||
        String(email || "").trim().toLowerCase() === "azibbutt94@gmail.com";
      return { isAdmin, email };
    }
  } catch {
    // Fallback to direct keys
  }

  const directEmail =
    window.localStorage.getItem("userEmail") ||
    window.localStorage.getItem("user_email") ||
    window.localStorage.getItem("email");
  const isAdmin =
    String(directEmail || "").trim().toLowerCase() === "azibbutt94@gmail.com";
  return { isAdmin, email: directEmail };
}

function enqueueOwnerSaleAlert(sale: OwnerSaleAlert) {
  if (typeof window === "undefined") return;
  try {
    const raw = window.localStorage.getItem(OWNER_SALES_QUEUE_KEY);
    const existing: OwnerSaleAlert[] = raw ? JSON.parse(raw) : [];
    const nextEntry: OwnerSaleAlert = {
      ...sale,
      id: sale.id || `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      createdAt: sale.createdAt || new Date().toLocaleTimeString(),
    };
    window.localStorage.setItem(
      OWNER_SALES_QUEUE_KEY,
      JSON.stringify([nextEntry, ...existing].slice(0, 20))
    );
  } catch {
    // Ignore storage errors
  }
}

function consumeOwnerSaleQueue(): OwnerSaleAlert[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(OWNER_SALES_QUEUE_KEY);
    if (!raw) return [];
    const parsed: OwnerSaleAlert[] = JSON.parse(raw);
    window.localStorage.removeItem(OWNER_SALES_QUEUE_KEY);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function parseCommandToPayload(
  rawText: string,
  isAdmin: boolean,
  userEmail: string | null
): Record<string, unknown> {
  const text = rawText.trim();
  const lower = text.toLowerCase();
  const role = isAdmin ? "admin" : "customer";

  const orderMatch = text.match(/^(?:order|buy|purchase)\s+(.+?)(?:\s+qty\s+(\d+))?$/i);
  if (orderMatch) {
    const productQuery = orderMatch[1].trim();
    const quantity = Math.max(1, Number(orderMatch[2]) || 1);
    return {
      type: "purchase_order",
      productQuery,
      productTitle: productQuery,
      quantity,
      customerEmail: userEmail || undefined,
      role,
    };
  }

  const discountMatch = text.match(/^discount\s+(\S+)\s+by\s+(\d+(?:\.\d+)?)%?$/i);
  if (discountMatch && isAdmin) {
    return {
      type: "apply_product_discount",
      productId: discountMatch[1].trim(),
      percentOff: Number(discountMatch[2]),
      role,
    };
  }

  if (lower.includes("overview") || lower.includes("summary") || lower.includes("stats")) {
    return { type: "store_overview", role };
  }

  if (lower.includes("recent order") || lower === "orders" || lower.includes("latest order")) {
    return { type: "recent_orders", limit: 10, role };
  }

  if (lower.startsWith("search ")) {
    return {
      type: "list_products",
      query: text.replace(/^search\s+/i, "").trim(),
      role,
    };
  }

  if (lower.includes("draft")) {
    return { type: "list_products", query: "draft", role };
  }

  if (
    lower.includes("list product") ||
    lower.includes("all product") ||
    lower.includes("catalog") ||
    lower === "products"
  ) {
    return { type: "list_products", role };
  }

  if (!isAdmin) {
    return {
      type: "purchase_order",
      productQuery: text,
      productTitle: text,
      quantity: 1,
      customerEmail: userEmail || undefined,
      role,
    };
  }

  return { type: "list_products", query: text, role };
}

function extractOrderFromData(
  data: Record<string, unknown>,
  replyText: string,
  fallbackTitle: string
): OrderConfirmation | undefined {
  const direct =
    (data?.orderConfirmation as Record<string, unknown> | undefined) ||
    (data?.order as Record<string, unknown> | undefined);

  if (direct && typeof direct === "object") {
    const orderNumber = (direct.orderNumber ??
      direct.order_number ??
      direct.name ??
      direct.id) as string | number | undefined;
    const title = String(
      direct.title || direct.productTitle || fallbackTitle || "Shopify Order"
    );
    const quantity = typeof direct.quantity === "number" ? direct.quantity : 1;
    const rawTotal = direct.total ?? direct.total_price;
    const currency = typeof direct.currency === "string" ? direct.currency : "";
    const total =
      typeof rawTotal === "string" || typeof rawTotal === "number"
        ? currency && !String(rawTotal).includes(currency)
          ? `${currency} ${rawTotal}`
          : String(rawTotal)
        : undefined;
    const checkoutUrl =
      typeof direct.checkoutUrl === "string"
        ? direct.checkoutUrl
        : typeof direct.order_status_url === "string"
        ? direct.order_status_url
        : undefined;

    if (orderNumber || direct.id || title) {
      return {
        orderNumber,
        orderId: (direct.orderId ?? direct.id) as string | number | undefined,
        title,
        quantity,
        total,
        checkoutUrl,
      };
    }
  }

  const match =
    typeof replyText === "string"
      ? replyText.match(/\(#?(\d+)\)\s*[—-]\s*Total:\s*([^\n]+)/i)
      : null;

  if (match) {
    return {
      orderNumber: `#${match[1]}`,
      title: fallbackTitle || "Shopify Order",
      total: match[2].trim(),
    };
  }

  return undefined;
}

export default function AiChatbotPage() {
  const [{ isAdmin, email: userEmail }, setAuthState] = useState<{
    isAdmin: boolean;
    email: string | null;
  }>({ isAdmin: false, email: null });

  const [messages, setMessages] = useState<ChatMessage[]>(INITIAL_MESSAGES);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saved">("idle");

  // Push alert state (Admin only, persisted in localStorage)
  const [pushEnabled, setPushEnabled] = useState(false);
  const pushNoticeSentRef = useRef(false);
  const lastPollRef = useRef<string>("");

  // Full Edit & Delete product state (Admin only)
  const [editingProduct, setEditingProduct] = useState<ShopifyProduct | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editPrice, setEditPrice] = useState("");
  const [editCompareAtPrice, setEditCompareAtPrice] = useState("");
  const [editInventory, setEditInventory] = useState("");
  const [editProductType, setEditProductType] = useState("");
  const [editVendor, setEditVendor] = useState("");
  const [editTags, setEditTags] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editStatus, setEditStatus] = useState<"active" | "draft" | "archived">(
    "active"
  );
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);

  const [orderPopup, setOrderPopup] = useState<OrderConfirmation | null>(null);
  const [ownerSalePopup, setOwnerSalePopup] = useState<OwnerSaleAlert | null>(null);
  const [orderBanner, setOrderBanner] = useState<string | null>(null);

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const storageKey = getChatStorageKey(isAdmin, userEmail);
  const pushStorageKey = getPushStorageKey(isAdmin, userEmail);

  function writeMessages(key: string, nextMessages: ChatMessage[]) {
    try {
      window.localStorage.setItem(key, JSON.stringify(nextMessages));
      setSaveStatus("saved");
    } catch (err) {
      console.warn("Could not save chat to localStorage:", err);
    }
  }

  function commitMessages(updater: (prev: ChatMessage[]) => ChatMessage[]) {
    setMessages((prev) => {
      const next = updater(prev);
      writeMessages(storageKey, next);
      return next;
    });
  }

  useEffect(() => {
    setAuthState(readAuthFromStorage());
  }, []);

  useEffect(() => {
    if (!isAdmin) {
      setPushEnabled(false);
      return;
    }
    try {
      const savedPush = window.localStorage.getItem(pushStorageKey) === "true";
      const browserGranted =
        typeof window !== "undefined" &&
        "Notification" in window &&
        Notification.permission === "granted";
      if (savedPush || browserGranted) {
        setPushEnabled(true);
        pushNoticeSentRef.current = true;
      }
    } catch {
      // Ignore storage errors
    }

    // Show any queued sale alerts from customer orders when entering Admin Mode
    const queuedSales = consumeOwnerSaleQueue();
    if (queuedSales.length > 0) {
      setOwnerSalePopup(queuedSales[0]);
    }
  }, [isAdmin, pushStorageKey]);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setMessages(parsed);
          setSaveStatus("saved");
          return;
        }
      }
    } catch (err) {
      console.warn("Could not load saved chat from localStorage:", err);
    }

    setMessages(INITIAL_MESSAGES);
    writeMessages(storageKey, INITIAL_MESSAGES);
  }, [storageKey]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  function triggerOrderPopup(orderData: OrderConfirmation) {
    const normalized: OrderConfirmation = {
      ...orderData,
      createdAt: orderData.createdAt || new Date().toLocaleTimeString(),
    };
    setOrderPopup(normalized);
    setOrderBanner(
      `Order confirmed${
        normalized.orderNumber
          ? ` ${
              String(normalized.orderNumber).startsWith("#")
                ? normalized.orderNumber
                : `#${normalized.orderNumber}`
            }`
          : ""
      } — ${normalized.title}`
    );
  }

  function triggerOwnerSaleAlert(sale: OwnerSaleAlert) {
    const normalized: OwnerSaleAlert = {
      ...sale,
      createdAt: sale.createdAt || new Date().toLocaleTimeString(),
    };
    if (isAdmin) {
      setOwnerSalePopup(normalized);
    } else {
      enqueueOwnerSaleAlert(normalized);
    }
  }

  async function handleEnablePush() {
    if (!isAdmin) return;
    if (typeof window !== "undefined" && "Notification" in window) {
      if (Notification.permission === "default") {
        try {
          await Notification.requestPermission();
        } catch {
          // Ignore permission prompt errors
        }
      }
    }
    setPushEnabled(true);
    try {
      window.localStorage.setItem(pushStorageKey, "true");
    } catch {
      // Ignore storage errors
    }
    if (!pushNoticeSentRef.current) {
      pushNoticeSentRef.current = true;
      commitMessages((prev) => [
        ...prev,
        {
          id: `push-enabled-${Date.now()}`,
          role: "assistant",
          text: "Push notifications enabled for new store orders.",
        },
      ]);
    }
  }

  function handleDisablePush() {
    setPushEnabled(false);
    try {
      window.localStorage.setItem(pushStorageKey, "false");
    } catch {
      // Ignore storage errors
    }
  }

  useEffect(() => {
    if (!isAdmin || !pushEnabled) return;
    if (!lastPollRef.current) {
      lastPollRef.current = new Date().toISOString();
    }

    const interval = setInterval(async () => {
      try {
        const sinceParam = encodeURIComponent(lastPollRef.current);
        const res = await fetch(`/api/webhooks/orders?since=${sinceParam}`);
        if (!res.ok) return;
        const data = await res.json();
        const alerts = Array.isArray(data?.alerts) ? data.alerts : [];
        if (alerts.length === 0) return;

        lastPollRef.current = new Date().toISOString();
        for (const alert of alerts) {
          const popupOrder: OrderConfirmation = {
            orderNumber: alert.orderNumber,
            title: alert.itemsSummary || "New Shopify Order",
            total: alert.totalPrice
              ? `${alert.currency || "USD"} ${alert.totalPrice}`
              : undefined,
            createdAt: alert.createdAt,
          };
          triggerOrderPopup(popupOrder);
          triggerOwnerSaleAlert({
            id: alert.id,
            orderNumber: alert.orderNumber,
            productTitle: alert.itemsSummary || "New Shopify Order",
            quantity: 1,
            total: alert.totalPrice
              ? `${alert.currency || "USD"} ${alert.totalPrice}`
              : undefined,
            customerEmail: alert.customerName || "Customer",
            createdAt: alert.createdAt,
          });
          commitMessages((prev) => [
            ...prev,
            {
              id: `alert-${alert.id || Date.now()}`,
              role: "assistant",
              text: `New order ${alert.orderNumber || ""} from ${
                alert.customerName || "Customer"
              } (${alert.itemsSummary || "Order"}) — ${alert.currency || "USD"} ${
                alert.totalPrice || ""
              }`.trim(),
              order: popupOrder,
            },
          ]);
          if (
            typeof window !== "undefined" &&
            "Notification" in window &&
            Notification.permission === "granted"
          ) {
            new Notification(`New Order ${alert.orderNumber || ""}`, {
              body: `${alert.customerName || "Customer"} • ${
                alert.currency || "USD"
              } ${alert.totalPrice || ""}`,
            });
          }
        }
      } catch {
        // Ignore transient poll errors
      }
    }, 5000);

    return () => clearInterval(interval);
  }, [isAdmin, pushEnabled]);

  async function sendToAssistant(
    promptText: string,
    explicitPayload?: Record<string, unknown>
  ) {
    const trimmed = promptText.trim();
    if (!trimmed || loading) return;

    commitMessages((prev) => [
      ...prev,
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        role: "user",
        text: trimmed,
      },
    ]);

    setLoading(true);

    const payload =
      explicitPayload || parseCommandToPayload(trimmed, isAdmin, userEmail);

    try {
      const res = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role: isAdmin ? "admin" : "customer",
          ...payload,
        }),
      });

      const data = await res.json();

      if (!res.ok || data?.success === false) {
        commitMessages((prev) => [
          ...prev,
          {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            role: "assistant",
            text:
              typeof data?.error === "string"
                ? data.error
                : "Could not complete that request.",
          },
        ]);
        return;
      }

      let formattedText =
        typeof data?.reply === "string"
          ? data.reply
          : typeof data?.message === "string"
          ? data.message
          : "Completed.";

      if (payload.type === "store_overview") {
        const shopName = data?.shop?.name || "Your Shopify Store";
        formattedText = `${shopName} — Products: ${data?.productCount ?? 0} (Active: ${
          data?.activeCount ?? 0
        }, Draft: ${data?.draftCount ?? 0}) • Recent Orders: ${
          data?.recentOrdersCount ?? 0
        }`;
      } else if (payload.type === "list_products") {
        const count = Array.isArray(data?.products) ? data.products.length : 0;
        formattedText =
          count > 0
            ? `Found ${count} product${count === 1 ? "" : "s"}:`
            : "No matching products found.";
      } else if (payload.type === "recent_orders") {
        const count = Array.isArray(data?.orders) ? data.orders.length : 0;
        formattedText =
          count > 0
            ? `Showing ${count} recent order${count === 1 ? "" : "s"}:`
            : "No recent orders found.";
      } else if (payload.type === "update_product" && data?.product) {
        formattedText = `Updated "${data.product.title}" — Price: $${
          data.product.variants?.[0]?.price || editPrice || "N/A"
        }${
          data.product.variants?.[0]?.compare_at_price
            ? ` (was $${data.product.variants[0].compare_at_price})`
            : ""
        } • Status: ${data.product.status || "active"}.`;
      } else if (payload.type === "apply_product_discount" && data?.product) {
        formattedText = `Applied ${payload.percentOff}% discount to "${
          data.product.title
        }" — New price: $${data.product.variants?.[0]?.price || "N/A"}.`;
      } else if (payload.type === "delete_product") {
        formattedText = `Deleted "${data?.title || trimmed}".`;
      }

      const createdOrder = extractOrderFromData(
        (data || {}) as Record<string, unknown>,
        formattedText,
        String(payload?.productTitle || payload?.productQuery || trimmed)
      );

      commitMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          role: "assistant",
          text: formattedText,
          products: Array.isArray(data?.products)
            ? data.products
            : data?.product
            ? [data.product]
            : undefined,
          orders: Array.isArray(data?.orders) ? data.orders : undefined,
          order: createdOrder,
        },
      ]);

      if (createdOrder) {
        triggerOrderPopup(createdOrder);
        triggerOwnerSaleAlert({
          orderNumber: createdOrder.orderNumber,
          productTitle: createdOrder.title,
          quantity: createdOrder.quantity ?? 1,
          total: createdOrder.total,
          customerEmail: userEmail || "Customer",
        });
      }
    } catch {
      commitMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          role: "assistant",
          text: "Network error while contacting /api/assistant.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!input.trim() || loading) return;
    const text = input;
    setInput("");
    void sendToAssistant(text);
  }

  function handleClearChat() {
    setMessages(INITIAL_MESSAGES);
    setOrderBanner(null);
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(INITIAL_MESSAGES));
      setSaveStatus("saved");
    } catch {
      // Ignore storage errors
    }
  }

  function openProductEdit(prod: ShopifyProduct) {
    const firstVariant = prod.variants?.[0];
    setEditingProduct(prod);
    setEditTitle(prod.title || "");
    setEditPrice(firstVariant?.price || "");
    setEditCompareAtPrice(firstVariant?.compare_at_price || "");
    setEditInventory(
      firstVariant?.inventory_quantity !== undefined
        ? String(firstVariant.inventory_quantity)
        : ""
    );
    setEditProductType(prod.product_type || "");
    setEditVendor(prod.vendor || "");
    setEditTags(prod.tags || "");
    setEditDescription((prod.body_html || "").replace(/<[^>]+>/g, ""));
    const st = prod.status;
    setEditStatus(st === "draft" || st === "archived" ? st : "active");
  }

  function handleApplyPercentInEditor(percentOff: number) {
    const basePrice = Number(editCompareAtPrice || editPrice);
    if (!Number.isFinite(basePrice) || basePrice <= 0) return;
    if (!editCompareAtPrice) {
      setEditCompareAtPrice(basePrice.toFixed(2));
    }
    const discounted = (basePrice * (1 - percentOff / 100)).toFixed(2);
    setEditPrice(discounted);
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingProduct) return;

    const target = editingProduct;
    setEditingProduct(null);

    await sendToAssistant(`Update product #${target.id}`, {
      type: "update_product",
      productId: target.id,
      updates: {
        title: editTitle.trim() || target.title,
        price: editPrice.trim() || undefined,
        compare_at_price: editCompareAtPrice.trim() || null,
        inventory_quantity:
          editInventory.trim() !== "" ? Number(editInventory.trim()) : undefined,
        product_type: editProductType.trim(),
        vendor: editVendor.trim(),
        tags: editTags.trim(),
        body_html: editDescription.trim()
          ? `<p>${editDescription.trim()}</p>`
          : "",
        status: editStatus,
      },
      role: "admin",
    });
  }

  async function handleConfirmDelete() {
    if (!pendingDelete) return;
    const target = pendingDelete;
    setPendingDelete(null);

    await sendToAssistant(`Delete product "${target.title}" (#${target.id})`, {
      type: "delete_product",
      productId: target.id,
      confirmed: true,
      role: "admin",
    });
  }

  return (
    <main className="min-h-screen bg-[#070b0a] text-zinc-100">
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 space-y-5">
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/[0.08] bg-[#0c1210] p-5">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-xl font-bold text-white sm:text-2xl">
                AI Store Assistant
              </h1>
              <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-300">
                {isAdmin ? "Admin Mode" : "Customer Mode"}
              </span>
              {saveStatus === "saved" && (
                <span className="rounded-full border border-white/[0.08] bg-[#111916] px-2.5 py-0.5 text-[11px] text-zinc-400">
                  Chat Saved
                </span>
              )}
              {isAdmin && pushEnabled && (
                <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] text-emerald-300">
                  Push Alerts On
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-zinc-400 sm:text-sm">
              {isAdmin
                ? "Inspect store stats, edit or discount products, view recent orders, or place orders."
                : "Browse items and place orders directly in chat."}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {isAdmin && !pushEnabled && (
              <button
                type="button"
                onClick={() => void handleEnablePush()}
                className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-2 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/25 cursor-pointer"
              >
                Enable Push
              </button>
            )}
            {isAdmin && pushEnabled && (
              <button
                type="button"
                onClick={handleDisablePush}
                className="rounded-xl border border-white/[0.1] bg-[#111916] px-3.5 py-2 text-xs font-medium text-zinc-300 transition hover:border-emerald-500/40 hover:text-white cursor-pointer"
              >
                Mute Push
              </button>
            )}
            <button
              type="button"
              onClick={handleClearChat}
              className="rounded-xl border border-white/[0.1] bg-[#111916] px-3.5 py-2 text-xs font-medium text-zinc-300 transition hover:border-emerald-500/40 hover:text-white cursor-pointer"
            >
              Clear Saved Chat
            </button>
          </div>
        </section>

        <section className="flex flex-wrap gap-2">
          {QUICK_ACTIONS.filter((a) => isAdmin || a.type === "list_products").map(
            (action) => (
              <button
                key={action.label}
                type="button"
                disabled={loading}
                onClick={() =>
                  void sendToAssistant(action.prompt, {
                    type: action.type,
                    query: action.query,
                    role: isAdmin ? "admin" : "customer",
                  })
                }
                className="rounded-xl border border-white/[0.09] bg-[#0c1210] px-3.5 py-2 text-xs font-medium text-zinc-200 transition hover:border-emerald-500/40 hover:text-emerald-300 disabled:opacity-50 cursor-pointer"
              >
                {action.label}
              </button>
            )
          )}
        </section>

        {orderBanner && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200 sm:text-sm">
            <span>{orderBanner}</span>
            <button
              type="button"
              onClick={() => setOrderBanner(null)}
              className="text-emerald-300 hover:text-white cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}

        <section className="flex h-[520px] flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#0c1210] p-4 sm:p-6">
          <div className="flex-1 overflow-y-auto space-y-4 pr-1">
            {messages.map((msg) => {
              const isUser = msg.role === "user";
              return (
                <div
                  key={msg.id}
                  className={`flex ${isUser ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-4 py-3 text-xs leading-relaxed sm:text-sm space-y-3 ${
                      isUser
                        ? "bg-emerald-500 text-zinc-950 font-medium"
                        : "border border-white/[0.07] bg-[#111916] text-zinc-100"
                    }`}
                  >
                    <p className="whitespace-pre-wrap">{msg.text}</p>

                    {msg.products && msg.products.length > 0 && (
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        {msg.products.map((prod) => {
                          const variant = prod.variants?.[0];
                          const priceVal = variant?.price;
                          const compareVal = variant?.compare_at_price;
                          return (
                            <div
                              key={prod.id}
                              className="rounded-xl border border-white/[0.08] bg-[#070b0a] p-3 space-y-2"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <span className="font-semibold text-white">
                                  {prod.title}
                                </span>
                                <div className="text-right">
                                  {priceVal && (
                                    <span className="text-xs font-bold text-emerald-400">
                                      ${priceVal}
                                    </span>
                                  )}
                                  {compareVal && (
                                    <span className="ml-1.5 text-[11px] line-through text-zinc-500">
                                      ${compareVal}
                                    </span>
                                  )}
                                </div>
                              </div>
                              {prod.status && (
                                <div className="text-[11px] text-zinc-400">
                                  Status: {prod.status}
                                </div>
                              )}
                              <div className="flex flex-wrap gap-1.5 pt-1">
                                <button
                                  type="button"
                                  onClick={() =>
                                    void sendToAssistant(`Order ${prod.title} qty 1`, {
                                      type: "purchase_order",
                                      productId: prod.id,
                                      productTitle: prod.title,
                                      quantity: 1,
                                      customerEmail: userEmail || undefined,
                                      role: isAdmin ? "admin" : "customer",
                                    })
                                  }
                                  className="flex-1 rounded-lg bg-emerald-500 px-2.5 py-1.5 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400 cursor-pointer"
                                >
                                  Order
                                </button>
                                {isAdmin && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => openProductEdit(prod)}
                                      className="rounded-lg border border-white/[0.12] bg-[#111916] px-2.5 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-emerald-500/40 hover:text-white cursor-pointer"
                                    >
                                      Edit
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void sendToAssistant(
                                          `Discount ${prod.id} by 20%`,
                                          {
                                            type: "apply_product_discount",
                                            productId: prod.id,
                                            percentOff: 20,
                                            role: "admin",
                                          }
                                        )
                                      }
                                      className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-medium text-emerald-300 transition hover:bg-emerald-500/20 cursor-pointer"
                                    >
                                      -20%
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setPendingDelete({
                                          id: prod.id,
                                          title: prod.title,
                                        })
                                      }
                                      className="rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 py-1.5 text-xs font-medium text-red-300 transition hover:bg-red-500/20 cursor-pointer"
                                    >
                                      Delete
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {msg.orders && msg.orders.length > 0 && (
                      <div className="space-y-2">
                        {msg.orders.map((ord, idx) => (
                          <div
                            key={ord.id || idx}
                            className="rounded-xl border border-white/[0.08] bg-[#070b0a] p-3 text-xs space-y-1"
                          >
                            <div className="flex items-center justify-between font-semibold text-white">
                              <span>
                                Order{" "}
                                {ord.name ||
                                  `#${ord.order_number || ord.id || idx + 1}`}
                              </span>
                              {ord.total_price && (
                                <span className="text-emerald-400">
                                  {ord.currency || "USD"} {ord.total_price}
                                </span>
                              )}
                            </div>
                            {ord.email && (
                              <div className="text-zinc-400">
                                Customer: {ord.email}
                              </div>
                            )}
                            {ord.financial_status && (
                              <div className="text-zinc-400">
                                Status: {ord.financial_status}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {msg.order && (
                      <div className="rounded-xl border border-emerald-500/30 bg-[#070b0a] p-3 text-xs space-y-1.5">
                        <div className="font-semibold text-emerald-300">
                          Order Confirmation
                          {msg.order.orderNumber ? ` #${msg.order.orderNumber}` : ""}
                        </div>
                        <div className="text-zinc-300">Item: {msg.order.title}</div>
                        {msg.order.quantity && (
                          <div className="text-zinc-400">
                            Quantity: {msg.order.quantity}
                          </div>
                        )}
                        {msg.order.total && (
                          <div className="font-semibold text-emerald-400">
                            Total: {msg.order.total}
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={() => setOrderPopup(msg.order!)}
                          className="mt-1 inline-block rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/20 cursor-pointer"
                        >
                          Open Order Pop-Up
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {loading && (
              <div className="flex justify-start">
                <div className="rounded-2xl border border-white/[0.07] bg-[#111916] px-4 py-2.5 text-xs text-zinc-400">
                  Working on your request...
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          <form
            onSubmit={handleFormSubmit}
            className="mt-4 flex gap-2 border-t border-white/[0.08] pt-4"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                isAdmin
                  ? "Try 'store overview', 'list products', 'recent orders', 'discount 123 by 20%', or 'order Shoes qty 1'..."
                  : "Ask for products or say 'Order Shoes qty 1'..."
              }
              className="flex-1 rounded-xl border border-white/[0.08] bg-[#070b0a] px-4 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading}
              className="rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50 cursor-pointer"
            >
              Send
            </button>
          </form>
        </section>
      </div>

      {/* Full Admin Product Editor Modal */}
      {editingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-lg rounded-2xl border border-white/[0.1] bg-[#0c1210] p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-white">
                Edit Product #{editingProduct.id}
              </h2>
              <div className="flex gap-1.5">
                {[10, 15, 20, 25].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => handleApplyPercentInEditor(pct)}
                    className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/20 cursor-pointer"
                  >
                    -{pct}%
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="sm:col-span-2">
                <label className="block text-zinc-400 mb-1">Title</label>
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full rounded-xl border border-white/[0.1] bg-[#070b0a] px-3 py-2 text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-zinc-400 mb-1">
                  Sale / Current Price
                </label>
                <input
                  type="text"
                  value={editPrice}
                  onChange={(e) => setEditPrice(e.target.value)}
                  className="w-full rounded-xl border border-white/[0.1] bg-[#070b0a] px-3 py-2 text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-zinc-400 mb-1">
                  Compare-at Price (Original)
                </label>
                <input
                  type="text"
                  value={editCompareAtPrice}
                  onChange={(e) => setEditCompareAtPrice(e.target.value)}
                  placeholder="e.g. 99.99"
                  className="w-full rounded-xl border border-white/[0.1] bg-[#070b0a] px-3 py-2 text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-zinc-400 mb-1">Stock Quantity</label>
                <input
                  type="text"
                  value={editInventory}
                  onChange={(e) => setEditInventory(e.target.value)}
                  placeholder="e.g. 25"
                  className="w-full rounded-xl border border-white/[0.1] bg-[#070b0a] px-3 py-2 text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-zinc-400 mb-1">Status</label>
                <select
                  value={editStatus}
                  onChange={(e) =>
                    setEditStatus(
                      e.target.value as "active" | "draft" | "archived"
                    )
                  }
                  className="w-full rounded-xl border border-white/[0.1] bg-[#070b0a] px-3 py-2 text-white focus:border-emerald-500 focus:outline-none"
                >
                  <option value="active">active</option>
                  <option value="draft">draft</option>
                  <option value="archived">archived</option>
                </select>
              </div>
              <div>
                <label className="block text-zinc-400 mb-1">Product Type</label>
                <input
                  type="text"
                  value={editProductType}
                  onChange={(e) => setEditProductType(e.target.value)}
                  className="w-full rounded-xl border border-white/[0.1] bg-[#070b0a] px-3 py-2 text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-zinc-400 mb-1">Vendor</label>
                <input
                  type="text"
                  value={editVendor}
                  onChange={(e) => setEditVendor(e.target.value)}
                  className="w-full rounded-xl border border-white/[0.1] bg-[#070b0a] px-3 py-2 text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-zinc-400 mb-1">Tags</label>
                <input
                  type="text"
                  value={editTags}
                  onChange={(e) => setEditTags(e.target.value)}
                  placeholder="sale, featured, winter"
                  className="w-full rounded-xl border border-white/[0.1] bg-[#070b0a] px-3 py-2 text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-zinc-400 mb-1">Description</label>
                <textarea
                  rows={3}
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  className="w-full rounded-xl border border-white/[0.1] bg-[#070b0a] px-3 py-2 text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="submit"
                className="flex-1 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 cursor-pointer"
              >
                Save All Changes
              </button>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="flex-1 rounded-xl border border-white/[0.1] bg-[#111916] px-4 py-2 text-xs font-semibold text-zinc-300 hover:text-white cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {pendingDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-red-500/40 bg-[#0c1210] p-6 shadow-2xl space-y-4">
            <h2 className="text-base font-bold text-white">
              Confirm Delete Product
            </h2>
            <p className="text-xs text-zinc-300 sm:text-sm">
              Permanently delete{" "}
              <span className="font-semibold text-white">
                &ldquo;{pendingDelete.title}&rdquo;
              </span>{" "}
              (#{pendingDelete.id})?
            </p>
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => void handleConfirmDelete()}
                className="flex-1 rounded-xl bg-red-500 px-4 py-2 text-xs font-semibold text-white hover:bg-red-400 cursor-pointer"
              >
                Delete Product
              </button>
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                className="flex-1 rounded-xl border border-white/[0.1] bg-[#111916] px-4 py-2 text-xs font-semibold text-zinc-300 hover:text-white cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {orderPopup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-emerald-500/40 bg-[#0c1210] p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between border-b border-white/[0.08] pb-3">
              <div>
                <span className="inline-block rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                  Order Placed
                </span>
                <h2 className="mt-1.5 text-lg font-bold text-white">
                  Order Confirmation
                  {orderPopup.orderNumber ? ` #${orderPopup.orderNumber}` : ""}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setOrderPopup(null)}
                className="rounded-lg px-2 py-1 text-sm text-zinc-400 hover:bg-white/[0.06] hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-2 rounded-xl border border-white/[0.07] bg-[#111916] p-4 text-xs sm:text-sm">
              <div className="flex justify-between gap-2">
                <span className="text-zinc-400">Item</span>
                <span className="font-semibold text-white text-right">
                  {orderPopup.title}
                </span>
              </div>
              {orderPopup.quantity !== undefined && (
                <div className="flex justify-between gap-2">
                  <span className="text-zinc-400">Quantity</span>
                  <span className="text-zinc-200">{orderPopup.quantity}</span>
                </div>
              )}
              {orderPopup.total && (
                <div className="flex justify-between gap-2">
                  <span className="text-zinc-400">Total</span>
                  <span className="font-bold text-emerald-400">
                    {orderPopup.total}
                  </span>
                </div>
              )}
              {orderPopup.createdAt && (
                <div className="flex justify-between gap-2">
                  <span className="text-zinc-400">Time</span>
                  <span className="text-zinc-400">{orderPopup.createdAt}</span>
                </div>
              )}
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              {orderPopup.checkoutUrl && (
                <a
                  href={orderPopup.checkoutUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 rounded-xl bg-emerald-500 px-4 py-2.5 text-center text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400 sm:text-sm"
                >
                  Complete Checkout
                </a>
              )}
              <button
                type="button"
                onClick={() => setOrderPopup(null)}
                className="flex-1 rounded-xl border border-white/[0.1] bg-[#111916] px-4 py-2.5 text-xs font-semibold text-zinc-200 transition hover:border-emerald-500/40 hover:text-white cursor-pointer sm:text-sm"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {isAdmin && ownerSalePopup && (
        <div className="fixed bottom-5 right-5 z-50 w-full max-w-sm rounded-2xl border border-emerald-400/50 bg-[#0c1210] p-5 shadow-2xl space-y-3">
          <div className="flex items-start justify-between gap-2 border-b border-white/[0.08] pb-2.5">
            <div>
              <span className="inline-block rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
                Store Owner Alert
              </span>
              <h3 className="mt-1 text-base font-bold text-white">
                Someone Bought Your Product!
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setOwnerSalePopup(null)}
              className="rounded-lg px-2 py-1 text-xs text-zinc-400 hover:bg-white/[0.06] hover:text-white cursor-pointer"
            >
              ✕
            </button>
          </div>

          <div className="space-y-1.5 rounded-xl border border-white/[0.07] bg-[#111916] p-3.5 text-xs">
            <div className="flex justify-between gap-2">
              <span className="text-zinc-400">Product</span>
              <span className="font-semibold text-white text-right">
                {ownerSalePopup.productTitle}
              </span>
            </div>
            {ownerSalePopup.orderNumber && (
              <div className="flex justify-between gap-2">
                <span className="text-zinc-400">Order</span>
                <span className="font-semibold text-emerald-300">
                  {String(ownerSalePopup.orderNumber).startsWith("#")
                    ? ownerSalePopup.orderNumber
                    : `#${ownerSalePopup.orderNumber}`}
                </span>
              </div>
            )}
            {ownerSalePopup.quantity !== undefined && (
              <div className="flex justify-between gap-2">
                <span className="text-zinc-400">Qty Sold</span>
                <span className="text-zinc-200">{ownerSalePopup.quantity}</span>
              </div>
            )}
            {ownerSalePopup.total && (
              <div className="flex justify-between gap-2">
                <span className="text-zinc-400">Sale Total</span>
                <span className="font-bold text-emerald-400">
                  {ownerSalePopup.total}
                </span>
              </div>
            )}
            {ownerSalePopup.customerEmail && (
              <div className="flex justify-between gap-2">
                <span className="text-zinc-400">Buyer</span>
                <span className="text-zinc-300 truncate max-w-[190px]">
                  {ownerSalePopup.customerEmail}
                </span>
              </div>
            )}
            {ownerSalePopup.createdAt && (
              <div className="flex justify-between gap-2">
                <span className="text-zinc-400">Time</span>
                <span className="text-zinc-400">{ownerSalePopup.createdAt}</span>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setOwnerSalePopup(null)}
            className="w-full rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400 cursor-pointer"
          >
            Got It
          </button>
        </div>
      )}
    </main>
  );
}