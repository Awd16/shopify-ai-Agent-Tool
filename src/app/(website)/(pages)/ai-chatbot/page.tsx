"use client";

import React, { useEffect, useRef, useState } from "react";

type PaymentMethodChoice = "cod" | "card";

interface AddressInfo {
  name?: string;
  address1?: string;
  city?: string;
  country?: string;
  phone?: string;
}

interface PendingOrderDraft {
  productId?: number | string;
  productQuery?: string;
  productTitle: string;
  quantity: number;
}

interface OrderConfirmation {
  orderNumber?: string | number;
  orderId?: string | number;
  title: string;
  quantity?: number;
  total?: string;
  paymentMethod?: string;
  checkoutUrl?: string;
  createdAt?: string;
  customerEmail?: string;
  billingAddress?: AddressInfo;
  shippingAddress?: AddressInfo;
}

interface OwnerSaleAlert {
  id?: string;
  orderNumber?: string | number;
  productTitle: string;
  quantity?: number;
  total?: string;
  paymentMethod?: string;
  customerEmail?: string;
  createdAt?: string;
  billingAddress?: AddressInfo;
  shippingAddress?: AddressInfo;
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

interface SavedChatEntry {
  key: string;
  label: string;
  updatedAt: string;
  preview: string;
  messages: ChatMessage[];
}

const OWNER_SALES_QUEUE_KEY = "obsidian_owner_sales_queue";
const ADMIN_EMAIL = "azibbutt94@gmail.com";

const INITIAL_MESSAGES: ChatMessage[] = [
  {
    id: "welcome",
    role: "assistant",
    text: "Welcome To The Store Assistant!",
  },
];

const QUICK_ACTIONS = [
  { label: "Store summary", type: "store_overview", prompt: "store overview" },
  { label: "All products", type: "list_products", prompt: "list products" },
  { label: "Recent orders", type: "recent_orders", prompt: "recent orders" },
  {
    label: "Draft items",
    type: "list_products",
    prompt: "search draft",
    query: "draft",
  },
];

function isAdminEmail(email?: string | null): boolean {
  return (email || "").trim().toLowerCase() === ADMIN_EMAIL;
}

function getChatStorageKey(isAdmin: boolean, email?: string | null): string {
  const cleanEmail = (email || "").trim().toLowerCase();
  if (isAdmin) {
    return `obsidian_chat_admin_${cleanEmail || ADMIN_EMAIL}`;
  }
  return `obsidian_chat_customer_session_${cleanEmail || "guest"}`;
}

function getPushStorageKey(isAdmin: boolean, email?: string | null): string {
  const cleanEmail = (email || "").trim().toLowerCase();
  return `obsidian_push_${isAdmin ? "admin" : "customer"}_${
    cleanEmail || ADMIN_EMAIL
  }`;
}

function getAdminSavedChatsIndexKey(
  isAdmin: boolean,
  email?: string | null
): string | null {
  if (!isAdmin || !isAdminEmail(email)) return null;
  return `obsidian_admin_saved_chats_index_${ADMIN_EMAIL}`;
}

function loadAdminSavedChats(
  isAdmin: boolean,
  email?: string | null
): SavedChatEntry[] {
  if (typeof window === "undefined") return [];
  const indexKey = getAdminSavedChatsIndexKey(isAdmin, email);
  if (!indexKey) return [];
  try {
    const raw = window.localStorage.getItem(indexKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveAdminChatEntry(
  isAdmin: boolean,
  email: string | null,
  chatKey: string,
  msgs: ChatMessage[]
): SavedChatEntry[] {
  if (typeof window === "undefined") return [];
  const indexKey = getAdminSavedChatsIndexKey(isAdmin, email);
  if (!indexKey) return [];
  try {
    const current = loadAdminSavedChats(isAdmin, email);
    const lastMsg = [...msgs].reverse().find((m) => m.id !== "welcome");
    const entry: SavedChatEntry = {
      key: chatKey,
      label: `Admin (${ADMIN_EMAIL})`,
      updatedAt: new Date().toLocaleTimeString(),
      preview: lastMsg?.text || "Saved admin conversation",
      messages: msgs,
    };
    const next = [
      entry,
      ...current.filter((item) => item.key !== chatKey),
    ].slice(0, 20);
    window.localStorage.setItem(indexKey, JSON.stringify(next));
    return next;
  } catch {
    return [];
  }
}

function deleteAdminChatEntry(
  isAdmin: boolean,
  email: string | null,
  targetKey: string
): SavedChatEntry[] {
  if (typeof window === "undefined") return [];
  const indexKey = getAdminSavedChatsIndexKey(isAdmin, email);
  if (!indexKey) return [];
  try {
    const next = loadAdminSavedChats(isAdmin, email).filter(
      (item) => item.key !== targetKey
    );
    window.localStorage.setItem(indexKey, JSON.stringify(next));
    if (window.localStorage.getItem(targetKey)) {
      window.localStorage.removeItem(targetKey);
    }
    return next;
  } catch {
    return [];
  }
}

function readAuthFromStorage(): { isAdmin: boolean; email: string | null } {
  if (typeof window === "undefined") {
    return { isAdmin: false, email: null };
  }

  const isLoggedIn =
    window.localStorage.getItem("is_logged_in") === "true" ||
    window.localStorage.getItem("isLoggedIn") === "true" ||
    Boolean(window.localStorage.getItem("token"));

  if (!isLoggedIn) {
    return { isAdmin: false, email: null };
  }

  try {
    const rawUser =
      window.localStorage.getItem("user") ||
      window.localStorage.getItem("auth_user") ||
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
        isAdminEmail(email) ||
        (role === "admin" &&
          (isAdminEmail(email) ||
            window.localStorage.getItem("is_admin") === "true"));
      return { isAdmin, email };
    }
  } catch {
    // Fallback to direct keys
  }

  const directEmail =
    window.localStorage.getItem("userEmail") ||
    window.localStorage.getItem("user_email") ||
    window.localStorage.getItem("email");
  const isAdmin = isAdminEmail(directEmail);
  return { isAdmin, email: directEmail };
}

function formatAddressLine(addr?: AddressInfo): string {
  if (!addr) return "";
  const parts = [addr.name, addr.address1, addr.city, addr.country, addr.phone]
    .map((p) => (p || "").trim())
    .filter(Boolean);
  return parts.join(", ");
}

function enqueueOwnerSaleAlert(sale: OwnerSaleAlert) {
  if (typeof window === "undefined") return;
  try {
    const raw = window.localStorage.getItem(OWNER_SALES_QUEUE_KEY);
    const existing: OwnerSaleAlert[] = raw ? JSON.parse(raw) : [];
    const nextEntry: OwnerSaleAlert = {
      ...sale,
      id:
        sale.id || `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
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

function parseOrderCommand(rawText: string): PendingOrderDraft | null {
  const text = rawText.trim();
  const match = text.match(
    /^(?:order|buy|purchase)\s+(.+?)(?:\s+qty\s+(\d+))?$/i
  );
  if (!match) return null;
  const productQuery = match[1].trim();
  const quantity = Math.max(1, Number(match[2]) || 1);
  return {
    productQuery,
    productTitle: productQuery,
    quantity,
  };
}

function parseCommandToPayload(
  rawText: string,
  isAdmin: boolean,
  userEmail: string | null,
  paymentMethod: PaymentMethodChoice,
  billingAddress?: AddressInfo,
  shippingAddress?: AddressInfo
): Record<string, unknown> {
  const text = rawText.trim();
  const lower = text.toLowerCase();
  const role = isAdmin ? "admin" : "customer";

  const parsedOrder = parseOrderCommand(text);
  if (parsedOrder) {
    return {
      type: "purchase_order",
      productQuery: parsedOrder.productQuery,
      productTitle: parsedOrder.productTitle,
      quantity: parsedOrder.quantity,
      paymentMethod,
      customerEmail: userEmail || undefined,
      billingAddress,
      shippingAddress,
      role,
    };
  }

  const discountMatch = text.match(
    /^discount\s+(\S+)\s+by\s+(\d+(?:\.\d+)?)%?$/i
  );
  if (discountMatch && isAdmin) {
    return {
      type: "apply_product_discount",
      productId: discountMatch[1].trim(),
      percentOff: Number(discountMatch[2]),
      role,
    };
  }

  if (
    lower.includes("overview") ||
    lower.includes("summary") ||
    lower.includes("stats")
  ) {
    return { type: "store_overview", role };
  }

  if (
    lower.includes("recent order") ||
    lower === "orders" ||
    lower.includes("latest order")
  ) {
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
    lower === "products" ||
    lower.includes("show product") ||
    lower.includes("find product")
  ) {
    return { type: "list_products", role };
  }

  return { type: "list_products", query: text, role };
}

function extractOrderFromData(
  data: Record<string, unknown>,
  replyText: string,
  fallbackTitle: string,
  fallbackPaymentLabel: string,
  fallbackBilling?: AddressInfo,
  fallbackShipping?: AddressInfo,
  fallbackEmail?: string | null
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

    const paymentMethod =
      typeof direct.paymentMethod === "string"
        ? direct.paymentMethod
        : fallbackPaymentLabel;

    const billingAddress =
      (direct.billingAddress as AddressInfo | undefined) ||
      (direct.billing_address as AddressInfo | undefined) ||
      fallbackBilling;
    const shippingAddress =
      (direct.shippingAddress as AddressInfo | undefined) ||
      (direct.shipping_address as AddressInfo | undefined) ||
      fallbackShipping;

    if (orderNumber || direct.id || title) {
      return {
        orderNumber,
        orderId: (direct.orderId ?? direct.id) as string | number | undefined,
        title,
        quantity,
        total,
        paymentMethod,
        checkoutUrl,
        customerEmail: String(
          direct.customerEmail || direct.email || fallbackEmail || "Customer"
        ),
        billingAddress,
        shippingAddress,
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
      paymentMethod: fallbackPaymentLabel,
      customerEmail: fallbackEmail || "Customer",
      billingAddress: fallbackBilling,
      shippingAddress: fallbackShipping,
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

  // Customer Billing, Shipping & Payment details for orders
  const [showAddressBox, setShowAddressBox] = useState(false);
  const [pendingOrderDraft, setPendingOrderDraft] =
    useState<PendingOrderDraft | null>(null);
  const [addressFormError, setAddressFormError] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodChoice>("cod");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [billingAddress1, setBillingAddress1] = useState("");
  const [billingCity, setBillingCity] = useState("");
  const [billingCountry, setBillingCountry] = useState("");
  const [shippingAddress1, setShippingAddress1] = useState("");
  const [shippingCity, setShippingCity] = useState("");
  const [shippingCountry, setShippingCountry] = useState("");

  // Admin-only Saved Chats state
  const [savedChatsOpen, setSavedChatsOpen] = useState(false);
  const [savedChatsList, setSavedChatsList] = useState<SavedChatEntry[]>([]);

  // Push alert state (Admin only)
  const [pushEnabled, setPushEnabled] = useState(false);
  const pushNoticeSentRef = useRef(false);
  const lastPollRef = useRef<string>("");
  const seenAlertIdsRef = useRef<Set<string>>(new Set());

  // Full Edit & Delete product state (Admin only)
  const [editingProduct, setEditingProduct] = useState<ShopifyProduct | null>(
    null
  );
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
  const [ownerSalePopup, setOwnerSalePopup] = useState<OwnerSaleAlert | null>(
    null
  );
  const [orderBanner, setOrderBanner] = useState<string | null>(null);

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const addressFormRef = useRef<HTMLFormElement | null>(null);
  const storageKey = getChatStorageKey(isAdmin, userEmail);
  const pushStorageKey = getPushStorageKey(isAdmin, userEmail);

  function getPaymentLabel(choice: PaymentMethodChoice): string {
    return choice === "card"
      ? "Card (Shopify Checkout)"
      : "Cash on Delivery (COD)";
  }

  function hasCompleteAddress(): boolean {
    return Boolean(
      customerName.trim() &&
        billingAddress1.trim() &&
        billingCity.trim() &&
        billingCountry.trim()
    );
  }

  function buildBillingAndShipping(): {
    billingAddress?: AddressInfo;
    shippingAddress?: AddressInfo;
  } {
    const billing: AddressInfo = {
      name: customerName.trim() || undefined,
      address1: billingAddress1.trim() || undefined,
      city: billingCity.trim() || undefined,
      country: billingCountry.trim() || undefined,
      phone: customerPhone.trim() || undefined,
    };

    const hasShipping =
      shippingAddress1.trim() || shippingCity.trim() || shippingCountry.trim();

    const shipping: AddressInfo = hasShipping
      ? {
          name: customerName.trim() || undefined,
          address1:
            shippingAddress1.trim() || billingAddress1.trim() || undefined,
          city: shippingCity.trim() || billingCity.trim() || undefined,
          country: shippingCountry.trim() || billingCountry.trim() || undefined,
          phone: customerPhone.trim() || undefined,
        }
      : billing;

    const hasAnyBilling = Object.values(billing).some(Boolean);
    const hasAnyShipping = Object.values(shipping).some(Boolean);

    return {
      billingAddress: hasAnyBilling ? billing : undefined,
      shippingAddress: hasAnyShipping ? shipping : undefined,
    };
  }

  function writeMessages(key: string, nextMessages: ChatMessage[]) {
    if (!isAdmin || !isAdminEmail(userEmail)) {
      setSavedChatsList([]);
      setSavedChatsOpen(false);
      setSaveStatus("idle");
      return;
    }

    try {
      window.localStorage.setItem(key, JSON.stringify(nextMessages));
      const updatedIndex = saveAdminChatEntry(
        isAdmin,
        userEmail,
        key,
        nextMessages
      );
      setSavedChatsList(updatedIndex);
      setSaveStatus("saved");
    } catch (err) {
      console.warn("Could not save admin chat to localStorage:", err);
    }
  }

  function commitMessages(updater: (prev: ChatMessage[]) => ChatMessage[]) {
    setMessages((prev) => {
      const next = updater(prev);
      writeMessages(storageKey, next);
      return next;
    });
  }

  function openAddressFormForDraft(draft: PendingOrderDraft) {
    setPendingOrderDraft(draft);
    setAddressFormError(null);
    setShowAddressBox(true);
    setTimeout(() => {
      addressFormRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    }, 50);
  }

  function requestOrderWithAddress(draft: PendingOrderDraft) {
    if (hasCompleteAddress()) {
      const { billingAddress, shippingAddress } = buildBillingAndShipping();
      void sendToAssistant(`Order ${draft.productTitle} qty ${draft.quantity}`, {
        type: "purchase_order",
        productId: draft.productId,
        productQuery: draft.productQuery || draft.productTitle,
        productTitle: draft.productTitle,
        quantity: draft.quantity,
        paymentMethod,
        customerEmail: userEmail || undefined,
        billingAddress,
        shippingAddress,
        role: isAdmin ? "admin" : "customer",
      });
      return;
    }

    openAddressFormForDraft(draft);
    commitMessages((prev) => [
      ...prev,
      {
        id: `ask-address-${Date.now()}`,
        role: "assistant",
        text: `Please enter your billing address, delivery address, and payment method (COD or Card) in the form above to confirm "${draft.productTitle}" (qty ${draft.quantity}).`,
      },
    ]);
  }

  function handleConfirmPendingOrder(e: React.FormEvent) {
    e.preventDefault();
    if (!pendingOrderDraft) return;
    if (!hasCompleteAddress()) {
      setAddressFormError(
        "Please fill in Full Name, Billing Street Address, City, and Country."
      );
      return;
    }

    const draft = pendingOrderDraft;
    setPendingOrderDraft(null);
    setAddressFormError(null);
    const { billingAddress, shippingAddress } = buildBillingAndShipping();

    void sendToAssistant(`Order ${draft.productTitle} qty ${draft.quantity}`, {
      type: "purchase_order",
      productId: draft.productId,
      productQuery: draft.productQuery || draft.productTitle,
      productTitle: draft.productTitle,
      quantity: draft.quantity,
      paymentMethod,
      customerEmail: userEmail || undefined,
      billingAddress,
      shippingAddress,
      role: isAdmin ? "admin" : "customer",
    });
  }

  useEffect(() => {
    const syncAuth = () => {
      const auth = readAuthFromStorage();
      setAuthState(auth);
      if (auth.isAdmin && isAdminEmail(auth.email)) {
        setSavedChatsList(loadAdminSavedChats(auth.isAdmin, auth.email));
      } else {
        setSavedChatsList([]);
        setSavedChatsOpen(false);
        setSaveStatus("idle");
      }
    };

    syncAuth();
    window.addEventListener("storage", syncAuth);
    window.addEventListener("auth-state-changed", syncAuth);
    return () => {
      window.removeEventListener("storage", syncAuth);
      window.removeEventListener("auth-state-changed", syncAuth);
    };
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

    const queuedSales = consumeOwnerSaleQueue();
    if (queuedSales.length > 0) {
      setOwnerSalePopup(queuedSales[0]);
    }
  }, [isAdmin, pushStorageKey]);

  useEffect(() => {
    if (!isAdmin || !isAdminEmail(userEmail)) {
      setMessages(INITIAL_MESSAGES);
      setSavedChatsList([]);
      setSavedChatsOpen(false);
      setSaveStatus("idle");
      return;
    }

    try {
      const saved = window.localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setMessages(parsed);
          setSaveStatus("saved");
          setSavedChatsList(loadAdminSavedChats(isAdmin, userEmail));
          return;
        }
      }
    } catch (err) {
      console.warn("Could not load saved admin chat from localStorage:", err);
    }

    setMessages(INITIAL_MESSAGES);
    setSavedChatsList(loadAdminSavedChats(isAdmin, userEmail));
  }, [storageKey, isAdmin, userEmail]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  function triggerOrderPopup(orderData: OrderConfirmation) {
    if (orderData.orderNumber !== undefined) {
      seenAlertIdsRef.current.add(String(orderData.orderNumber));
    }
    if (orderData.orderId !== undefined) {
      seenAlertIdsRef.current.add(String(orderData.orderId));
    }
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
      } — ${normalized.title}${
        normalized.paymentMethod ? ` (${normalized.paymentMethod})` : ""
      }`
    );
  }

  function triggerOwnerSaleAlert(sale: OwnerSaleAlert) {
    if (sale.id) {
      seenAlertIdsRef.current.add(String(sale.id));
    }
    if (sale.orderNumber !== undefined) {
      seenAlertIdsRef.current.add(String(sale.orderNumber));
    }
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
    if (!isAdmin) return;
    if (!lastPollRef.current) {
      lastPollRef.current = new Date(Date.now() - 10000).toISOString();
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
          const alertKey = String(
            alert.id || `${alert.orderNumber}-${alert.createdAt}`
          );
          if (
            seenAlertIdsRef.current.has(alertKey) ||
            (alert.orderNumber &&
              seenAlertIdsRef.current.has(String(alert.orderNumber)))
          ) {
            continue;
          }
          seenAlertIdsRef.current.add(alertKey);
          if (alert.orderNumber) {
            seenAlertIdsRef.current.add(String(alert.orderNumber));
          }

          const popupOrder: OrderConfirmation = {
            orderNumber: alert.orderNumber,
            title: alert.itemsSummary || "New Shopify Order",
            total: alert.totalPrice
              ? `${alert.currency || "USD"} ${alert.totalPrice}`
              : undefined,
            paymentMethod: alert.paymentMethod || "Order",
            createdAt: alert.createdAt,
            customerEmail: alert.customerName || "Customer",
            billingAddress: alert.billingAddress,
            shippingAddress: alert.shippingAddress,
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
            paymentMethod: alert.paymentMethod || "Order",
            customerEmail: alert.customerName || "Customer",
            createdAt: alert.createdAt,
            billingAddress: alert.billingAddress,
            shippingAddress: alert.shippingAddress,
          });

          if (
            pushEnabled &&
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

    const lower = trimmed.toLowerCase();
    if (
      !explicitPayload &&
      (lower.includes("where is the form") ||
        lower.includes("address form") ||
        lower.includes("delivery form") ||
        lower === "help")
    ) {
      commitMessages((prev) => [
        ...prev,
        { id: `${Date.now()}`, role: "user", text: trimmed },
        {
          id: `${Date.now() + 1}`,
          role: "assistant",
          text: isAdmin
            ? "Use the quick actions above to view store overview, all products, recent orders, or drafts, and use Edit / -20% / Delete on any product card."
            : "Click 'Delivery & Payment' above (or start an order like 'Order Shoes qty 1') to enter your billing/delivery address and choose Cash on Delivery (COD) or Card (Shopify Checkout).",
        },
      ]);
      if (!isAdmin) {
        setShowAddressBox(true);
        setTimeout(() => {
          addressFormRef.current?.scrollIntoView({
            behavior: "smooth",
            block: "nearest",
          });
        }, 50);
      }
      return;
    }

    if (!explicitPayload && !isAdmin) {
      const orderIntent = parseOrderCommand(trimmed);
      if (orderIntent && !hasCompleteAddress()) {
        commitMessages((prev) => [
          ...prev,
          {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            role: "user",
            text: trimmed,
          },
        ]);
        requestOrderWithAddress(orderIntent);
        return;
      }
    }

    commitMessages((prev) => [
      ...prev,
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        role: "user",
        text: trimmed,
      },
    ]);

    setLoading(true);

    const { billingAddress, shippingAddress } = buildBillingAndShipping();
    const payload =
      explicitPayload ||
      parseCommandToPayload(
        trimmed,
        isAdmin,
        userEmail,
        paymentMethod,
        billingAddress,
        shippingAddress
      );

    const effectivePayment: PaymentMethodChoice =
      payload.paymentMethod === "card" ? "card" : paymentMethod;
    const effectivePaymentLabel = getPaymentLabel(effectivePayment);
    const effectiveBilling =
      (payload.billingAddress as AddressInfo | undefined) || billingAddress;
    const effectiveShipping =
      (payload.shippingAddress as AddressInfo | undefined) || shippingAddress;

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
        formattedText = `${shopName} — Products: ${
          data?.productCount ?? 0
        } (Active: ${data?.activeCount ?? 0}, Draft: ${
          data?.draftCount ?? 0
        }) • Recent Orders: ${data?.recentOrdersCount ?? 0}`;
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
        String(payload?.productTitle || payload?.productQuery || trimmed),
        effectivePaymentLabel,
        effectiveBilling,
        effectiveShipping,
        userEmail
      );

      if (createdOrder) {
        triggerOrderPopup(createdOrder);
        triggerOwnerSaleAlert({
          orderNumber: createdOrder.orderNumber,
          productTitle: createdOrder.title,
          quantity: createdOrder.quantity || 1,
          total: createdOrder.total,
          paymentMethod: createdOrder.paymentMethod || effectivePaymentLabel,
          customerEmail: createdOrder.customerEmail || userEmail || "Customer",
          billingAddress: createdOrder.billingAddress || effectiveBilling,
          shippingAddress: createdOrder.shippingAddress || effectiveShipping,
        });
      }

      commitMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          role: "assistant",
          text: formattedText,
          products: Array.isArray(data?.products) ? data.products : undefined,
          orders: Array.isArray(data?.orders) ? data.orders : undefined,
          order: createdOrder,
        },
      ]);
    } catch {
      commitMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          role: "assistant",
          text: "Network error while contacting the assistant.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function startEditing(product: ShopifyProduct) {
    const v = product.variants?.[0];
    setEditingProduct(product);
    setEditTitle(product.title || "");
    setEditPrice(v?.price ? String(v.price) : "");
    setEditCompareAtPrice(v?.compare_at_price ? String(v.compare_at_price) : "");
    setEditInventory(
      typeof v?.inventory_quantity === "number"
        ? String(v.inventory_quantity)
        : ""
    );
    setEditProductType(product.product_type || "");
    setEditVendor(product.vendor || "");
    setEditTags(product.tags || "");
    setEditDescription(product.body_html || "");
    const st = String(product.status || "active").toLowerCase();
    setEditStatus(st === "draft" || st === "archived" ? st : "active");
  }

  async function handleSaveProductEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingProduct || !isAdmin) return;
    const target = editingProduct;
    setEditingProduct(null);
    await sendToAssistant(`Edit ${target.title}`, {
      type: "update_product",
      productId: target.id,
      title: editTitle.trim() || target.title,
      price: editPrice.trim() || undefined,
      compareAtPrice: editCompareAtPrice.trim() || undefined,
      inventoryQuantity:
        editInventory.trim() !== "" ? Number(editInventory) : undefined,
      productType: editProductType.trim(),
      vendor: editVendor.trim(),
      tags: editTags.trim(),
      description: editDescription.trim(),
      status: editStatus,
      role: "admin",
    });
  }

  async function handleConfirmDelete() {
    if (!pendingDelete || !isAdmin) return;
    const target = pendingDelete;
    setPendingDelete(null);
    await sendToAssistant(`Delete ${target.title}`, {
      type: "delete_product",
      productId: target.id,
      title: target.title,
      role: "admin",
    });
  }

  function handleClearCurrentChat() {
    setMessages(INITIAL_MESSAGES);
    try {
      window.localStorage.removeItem(storageKey);
      if (isAdmin && isAdminEmail(userEmail)) {
        setSavedChatsList(deleteAdminChatEntry(isAdmin, userEmail, storageKey));
      }
    } catch {
      // Ignore storage errors
    }
    setSaveStatus("idle");
    setOrderBanner(null);
  }

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 space-y-6 text-zinc-100">
      {/* Header & Controls */}
      <section className="rounded-2xl border border-zinc-800 bg-[#0c1210] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold text-white">
                Product Assistant
              </h1>
              <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-300">
                {isAdmin ? "Admin Mode" : "Customer Mode"}
              </span>
              {isAdmin && saveStatus === "saved" && (
                <span className="rounded-full border border-zinc-700 bg-zinc-900 px-2.5 py-0.5 text-xs text-zinc-300">
                  Chat Saved
                </span>
              )}
            </div>
            <p className="text-xs text-zinc-400 mt-1">
              {isAdmin
                ? "Manage products, discounts, orders, saved chats, and live order notifications."
                : "Search products, enter delivery details, choose COD or Card checkout, and order cleanly."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  setSavedChatsList(loadAdminSavedChats(isAdmin, userEmail));
                  setSavedChatsOpen((prev) => !prev);
                }}
                className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-500/20 cursor-pointer"
              >
                Saved Chats ({savedChatsList.length})
              </button>
            )}

            {!isAdmin && (
              <button
                type="button"
                onClick={() => setShowAddressBox((prev) => !prev)}
                className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800 cursor-pointer"
              >
                Delivery &amp; Payment
              </button>
            )}

            {isAdmin && (
              <button
                type="button"
                onClick={pushEnabled ? handleDisablePush : handleEnablePush}
                className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800 cursor-pointer"
              >
                {pushEnabled ? "Push Alerts: On" : "Enable Push Alerts"}
              </button>
            )}

            <button
              type="button"
              onClick={handleClearCurrentChat}
              className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:bg-zinc-800 cursor-pointer"
            >
              Clear Current Chat
            </button>
          </div>
        </div>

        {/* Admin-Only Saved Chats Panel (View & Delete) */}
        {isAdmin && savedChatsOpen && (
          <div className="rounded-xl border border-zinc-800 bg-[#080d0b] p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-200">
                Admin Saved Chats ({savedChatsList.length})
              </span>
              <button
                type="button"
                onClick={() => setSavedChatsOpen(false)}
                className="text-xs text-zinc-400 hover:text-white cursor-pointer"
              >
                Close
              </button>
            </div>

            {savedChatsList.length === 0 ? (
              <p className="text-xs text-zinc-400">
                No saved admin chats yet.
              </p>
            ) : (
              <div className="space-y-2">
                {savedChatsList.map((entry) => (
                  <div
                    key={entry.key}
                    className="flex items-center justify-between gap-3 rounded-lg border border-zinc-800/80 bg-[#0c1210] px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-white">
                        {entry.preview}
                      </p>
                      <p className="text-[11px] text-zinc-400">
                        {entry.label} • {entry.updatedAt}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setMessages(entry.messages);
                          setSavedChatsOpen(false);
                        }}
                        className="rounded-md bg-emerald-500/15 px-2.5 py-1 text-xs font-medium text-emerald-300 hover:bg-emerald-500/25 cursor-pointer"
                      >
                        View
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setSavedChatsList(
                            deleteAdminChatEntry(
                              isAdmin,
                              userEmail,
                              entry.key
                            )
                          )
                        }
                        className="rounded-md bg-rose-500/15 px-2.5 py-1 text-xs font-medium text-rose-300 hover:bg-rose-500/25 cursor-pointer"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Quick Actions */}
        <div className="flex flex-wrap gap-2">
          {QUICK_ACTIONS.map((qa) => (
            <button
              key={qa.label}
              type="button"
              onClick={() =>
                void sendToAssistant(
                  qa.prompt,
                  qa.query
                    ? { type: qa.type, query: qa.query }
                    : { type: qa.type }
                )
              }
              className="rounded-lg border border-zinc-800 bg-[#080d0b] px-3 py-1.5 text-xs text-zinc-300 hover:border-emerald-500/40 hover:text-emerald-300 cursor-pointer"
            >
              {qa.label}
            </button>
          ))}
        </div>

        {/* Customer Address & Payment Box */}
        {!isAdmin && showAddressBox && (
          <form
            ref={addressFormRef}
            onSubmit={handleConfirmPendingOrder}
            className="rounded-xl border border-zinc-800 bg-[#080d0b] p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold text-white">
                {pendingOrderDraft
                  ? `Confirm Order: ${pendingOrderDraft.productTitle} (Qty ${pendingOrderDraft.quantity})`
                  : "Delivery & Payment Details"}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setShowAddressBox(false);
                  setPendingOrderDraft(null);
                  setAddressFormError(null);
                }}
                className="text-xs text-zinc-400 hover:text-white cursor-pointer"
              >
                Hide
              </button>
            </div>

            {addressFormError && (
              <p className="text-xs text-rose-300">{addressFormError}</p>
            )}

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <input
                type="text"
                placeholder="Full Name *"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="rounded-lg border border-zinc-800 bg-[#0c1210] px-3 py-2 text-xs text-white"
              />
              <input
                type="text"
                placeholder="Phone Number"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                className="rounded-lg border border-zinc-800 bg-[#0c1210] px-3 py-2 text-xs text-white"
              />
              <input
                type="text"
                placeholder="Billing Street Address *"
                value={billingAddress1}
                onChange={(e) => setBillingAddress1(e.target.value)}
                className="rounded-lg border border-zinc-800 bg-[#0c1210] px-3 py-2 text-xs text-white"
              />
              <input
                type="text"
                placeholder="Billing City *"
                value={billingCity}
                onChange={(e) => setBillingCity(e.target.value)}
                className="rounded-lg border border-zinc-800 bg-[#0c1210] px-3 py-2 text-xs text-white"
              />
              <input
                type="text"
                placeholder="Billing Country *"
                value={billingCountry}
                onChange={(e) => setBillingCountry(e.target.value)}
                className="rounded-lg border border-zinc-800 bg-[#0c1210] px-3 py-2 text-xs text-white"
              />
              <select
                value={paymentMethod}
                onChange={(e) =>
                  setPaymentMethod(e.target.value as PaymentMethodChoice)
                }
                className="rounded-lg border border-zinc-800 bg-[#0c1210] px-3 py-2 text-xs text-white"
              >
                <option value="cod">Cash on Delivery (COD)</option>
                <option value="card">Card (Shopify Checkout)</option>
              </select>
              <input
                type="text"
                placeholder="Shipping Address (optional if same)"
                value={shippingAddress1}
                onChange={(e) => setShippingAddress1(e.target.value)}
                className="rounded-lg border border-zinc-800 bg-[#0c1210] px-3 py-2 text-xs text-white"
              />
              <input
                type="text"
                placeholder="Shipping City (optional)"
                value={shippingCity}
                onChange={(e) => setShippingCity(e.target.value)}
                className="rounded-lg border border-zinc-800 bg-[#0c1210] px-3 py-2 text-xs text-white"
              />
              <input
                type="text"
                placeholder="Shipping Country (optional)"
                value={shippingCountry}
                onChange={(e) => setShippingCountry(e.target.value)}
                className="rounded-lg border border-zinc-800 bg-[#0c1210] px-3 py-2 text-xs text-white sm:col-span-2"
              />
            </div>

            {pendingOrderDraft && (
              <button
                type="submit"
                className="rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 cursor-pointer"
              >
                Place Order Now
              </button>
            )}
          </form>
        )}
      </section>

      {orderBanner && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-500/30 bg-emerald-950/30 px-4 py-2.5 text-xs text-emerald-200">
          <span>{orderBanner}</span>
          <button
            type="button"
            onClick={() => setOrderBanner(null)}
            className="text-emerald-300 hover:text-white cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Messages Feed */}
      <section className="rounded-2xl border border-zinc-800 bg-[#0c1210] p-4 sm:p-6 space-y-4 min-h-[340px]">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`space-y-3 ${
              m.role === "user" ? "flex flex-col items-end" : ""
            }`}
          >
            <div
              className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm ${
                m.role === "user"
                  ? "bg-emerald-500 text-zinc-950 font-medium"
                  : "bg-[#080d0b] border border-zinc-800 text-zinc-100"
              }`}
            >
              {m.text}
            </div>

            {Array.isArray(m.products) && m.products.length > 0 && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 w-full">
                {m.products.map((prod) => {
                  const price = prod.variants?.[0]?.price || "N/A";
                  return (
                    <div
                      key={String(prod.id)}
                      className="rounded-xl border border-zinc-800 bg-[#080d0b] p-4 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-semibold text-white">
                          {prod.title}
                        </h3>
                        <span className="rounded bg-zinc-800 px-2 py-0.5 text-[11px] text-zinc-300">
                          {prod.status || "active"}
                        </span>
                      </div>
                      <p className="text-xs text-emerald-300 font-medium">
                        Price: ${price}
                      </p>
                      <div className="flex flex-wrap gap-2 pt-1">
                        {!isAdmin ? (
                          <button
                            type="button"
                            onClick={() =>
                              requestOrderWithAddress({
                                productId: prod.id,
                                productTitle: prod.title,
                                quantity: 1,
                              })
                            }
                            className="rounded-lg bg-emerald-500 px-3 py-1 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 cursor-pointer"
                          >
                            Order Now
                          </button>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => startEditing(prod)}
                              className="rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-xs text-zinc-200 hover:bg-zinc-800 cursor-pointer"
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
                              className="rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-xs text-amber-300 hover:bg-zinc-800 cursor-pointer"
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
                              className="rounded-lg border border-rose-500/30 bg-rose-950/30 px-2.5 py-1 text-xs text-rose-300 hover:bg-rose-950/50 cursor-pointer"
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

            {Array.isArray(m.orders) && m.orders.length > 0 && (
              <div className="space-y-2 w-full">
                {m.orders.map((ord, idx) => (
                  <div
                    key={String(ord.id || ord.name || idx)}
                    className="rounded-xl border border-zinc-800 bg-[#080d0b] p-3 text-xs text-zinc-300 flex flex-wrap items-center justify-between gap-2"
                  >
                    <span>
                      <strong className="text-white">
                        {ord.name || `#${ord.order_number || idx + 1}`}
                      </strong>{" "}
                      — {ord.email || "Customer"}
                    </span>
                    <span className="text-emerald-300 font-medium">
                      {ord.currency || ""} {ord.total_price || "0.00"} (
                      {ord.financial_status || "paid"})
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
        <div ref={bottomRef} />
      </section>

      {/* Input Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendToAssistant(input);
          setInput("");
        }}
        className="flex gap-2"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={
            isAdmin
              ? "Ask about overview, products, orders, drafts, or discount..."
              : "Search products or type 'Order Product Name qty 1'..."
          }
          className="flex-1 rounded-xl border border-zinc-800 bg-[#0c1210] px-4 py-3 text-sm text-white focus:outline-none focus:border-emerald-500"
        />
        <button
          type="submit"
          disabled={loading}
          className="rounded-xl bg-emerald-500 px-5 py-3 text-sm font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50 cursor-pointer"
        >
          {loading ? "Sending..." : "Send"}
        </button>
      </form>

      {/* Admin Edit Modal */}
      {isAdmin && editingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <form
            onSubmit={handleSaveProductEdit}
            className="w-full max-w-lg rounded-2xl border border-zinc-800 bg-[#0c1210] p-6 space-y-3"
          >
            <h2 className="text-base font-bold text-white">
              Edit Product: {editingProduct.title}
            </h2>
            <input
              type="text"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              placeholder="Title"
              className="w-full rounded-lg border border-zinc-800 bg-[#080d0b] px-3 py-2 text-xs text-white"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={editPrice}
                onChange={(e) => setEditPrice(e.target.value)}
                placeholder="Price"
                className="rounded-lg border border-zinc-800 bg-[#080d0b] px-3 py-2 text-xs text-white"
              />
              <input
                type="text"
                value={editCompareAtPrice}
                onChange={(e) => setEditCompareAtPrice(e.target.value)}
                placeholder="Compare at price"
                className="rounded-lg border border-zinc-800 bg-[#080d0b] px-3 py-2 text-xs text-white"
              />
              <input
                type="text"
                value={editInventory}
                onChange={(e) => setEditInventory(e.target.value)}
                placeholder="Inventory qty"
                className="rounded-lg border border-zinc-800 bg-[#080d0b] px-3 py-2 text-xs text-white"
              />
              <select
                value={editStatus}
                onChange={(e) =>
                  setEditStatus(
                    e.target.value as "active" | "draft" | "archived"
                  )
                }
                className="rounded-lg border border-zinc-800 bg-[#080d0b] px-3 py-2 text-xs text-white"
              >
                <option value="active">active</option>
                <option value="draft">draft</option>
                <option value="archived">archived</option>
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="rounded-lg border border-zinc-700 px-3 py-1.5 text-xs text-zinc-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-emerald-500 px-4 py-1.5 text-xs font-semibold text-zinc-950 cursor-pointer"
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Admin Delete Confirmation Modal */}
      {isAdmin && pendingDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-zinc-800 bg-[#0c1210] p-6 space-y-4">
            <h2 className="text-base font-bold text-white">Delete Product?</h2>
            <p className="text-xs text-zinc-300">
              Delete &ldquo;{pendingDelete.title}&rdquo; from your store?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                className="rounded-lg border border-zinc-700 px-3 py-1.5 text-xs text-zinc-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDelete()}
                className="rounded-lg bg-rose-600 px-4 py-1.5 text-xs font-semibold text-white cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Order Confirmation Popup */}
      {orderPopup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-md rounded-2xl border border-emerald-500/30 bg-[#0c1210] p-6 space-y-3">
            <h2 className="text-base font-bold text-emerald-300">
              Order Confirmed
            </h2>
            <p className="text-xs text-zinc-200">{orderPopup.title}</p>
            {orderPopup.orderNumber && (
              <p className="text-xs text-zinc-400">
                Order: {orderPopup.orderNumber}
              </p>
            )}
            {orderPopup.total && (
              <p className="text-xs text-zinc-300">Total: {orderPopup.total}</p>
            )}
            {orderPopup.paymentMethod && (
              <p className="text-xs text-zinc-400">
                Payment: {orderPopup.paymentMethod}
              </p>
            )}
            {orderPopup.shippingAddress &&
              formatAddressLine(orderPopup.shippingAddress) && (
                <p className="text-xs text-zinc-400">
                  Ship to: {formatAddressLine(orderPopup.shippingAddress)}
                </p>
              )}
            {orderPopup.checkoutUrl && (
              <a
                href={orderPopup.checkoutUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-block rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-zinc-950"
              >
                Open Checkout
              </a>
            )}
            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setOrderPopup(null)}
                className="rounded-lg border border-zinc-700 px-3 py-1.5 text-xs text-white cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Admin New Sale Alert Popup */}
      {isAdmin && ownerSalePopup && (
        <div className="fixed bottom-4 right-4 z-50 w-full max-w-sm rounded-2xl border border-emerald-500/40 bg-[#0c1210] p-4 shadow-2xl space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-emerald-300">
              New Store Order Alert
            </span>
            <button
              type="button"
              onClick={() => setOwnerSalePopup(null)}
              className="text-xs text-zinc-400 hover:text-white cursor-pointer"
            >
              Close
            </button>
          </div>
          <p className="text-xs text-white font-medium">
            {ownerSalePopup.productTitle}
          </p>
          <p className="text-[11px] text-zinc-400">
            {ownerSalePopup.customerEmail || "Customer"} •{" "}
            {ownerSalePopup.total || ""} • {ownerSalePopup.paymentMethod || ""}
          </p>
        </div>
      )}
    </main>
  );
}