"use client";

import { useEffect, useRef, useState } from "react";

interface ShopifyVariant {
  id: number;
  title: string;
  price: string;
  inventory_quantity?: number;
}

interface ShopifyProduct {
  id: number;
  title: string;
  body_html?: string;
  product_type?: string;
  status: "active" | "draft" | "archived";
  variants?: ShopifyVariant[];
  images?: Array<{ src: string }>;
}

interface PendingDelete {
  id: number;
  title: string;
  status: string;
  price?: string;
}

interface ChatMessage {
  id: string;
  role: "assistant" | "user";
  text: string;
  products?: ShopifyProduct[];
  pendingDelete?: PendingDelete;
}

const QUICK_PROMPTS = [
  { label: "Store summary", command: "store overview" },
  { label: "All products", command: "list products" },
  { label: "Draft items", command: "search draft" },
];

export default function ChatPage() {
  const STORE_DOMAIN =
    process.env.NEXT_PUBLIC_SHOPIFY_STORE_DOMAIN ||
    "brotherhood-f5g25mtk.myshopify.com";

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      text: "Ask me anything about your store.",
    },
  ]);

  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  const [editingProduct, setEditingProduct] = useState<ShopifyProduct | null>(
    null
  );
  const [editTitle, setEditTitle] = useState("");
  const [editPrice, setEditPrice] = useState("");
  const [editStatus, setEditStatus] = useState<
    "active" | "draft" | "archived"
  >("active");

  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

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
      body: JSON.stringify(payload),
    });
    return res.json();
  }

  async function handleCommand(rawText: string) {
    const text = rawText.trim();
    if (!text || loading) return;

    appendMessage({ role: "user", text });
    setInput("");
    setLoading(true);

    try {
      const lower = text.toLowerCase();

      if (
        lower === "store" ||
        lower.includes("store overview") ||
        lower.includes("store summary") ||
        lower.includes("store info") ||
        lower.includes("shop info") ||
        lower.includes("orders")
      ) {
        const data = await callAssistantApi({ type: "store_overview" });
        if (!data.success) {
          appendMessage({
            role: "assistant",
            text: `Couldn't load store summary: ${data.error}`,
          });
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
          appendMessage({
            role: "assistant",
            text: data.error || `Couldn't find product #${productId}.`,
          });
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
          appendMessage({
            role: "assistant",
            text: `Update failed: ${data.error}`,
          });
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
        const status = statusRaw.toLowerCase() as
          | "active"
          | "draft"
          | "archived";
        const data = await callAssistantApi({
          type: "update_product",
          productId,
          updates: { status },
        });
        if (!data.success) {
          appendMessage({
            role: "assistant",
            text: `Update failed: ${data.error}`,
          });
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
          appendMessage({
            role: "assistant",
            text: `Update failed: ${data.error}`,
          });
        } else {
          appendMessage({
            role: "assistant",
            text: `Renamed product to "${data.product.title}".`,
            products: [data.product],
          });
        }
        return;
      }

      const inspectMatch = text.match(
        /^(?:inspect|get|show)\s+(?:product\s+)?(\d+)$/i
      );
      if (inspectMatch) {
        const productId = inspectMatch[1];
        const data = await callAssistantApi({ type: "get_product", productId });
        if (!data.success) {
          appendMessage({
            role: "assistant",
            text: `Lookup failed: ${data.error}`,
          });
        } else {
          const p: ShopifyProduct = data.product;
          const variantSummary = (p.variants || [])
            .map(
              (v) =>
                `• ${v.title}: $${v.price} (${v.inventory_quantity ?? "n/a"} in stock)`
            )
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
        appendMessage({
          role: "assistant",
          text: `Couldn't fetch products: ${data.error}`,
        });
        return;
      }

      const products: ShopifyProduct[] = data.products || [];
      if (products.length === 0) {
        appendMessage({
          role: "assistant",
          text: query
            ? `No products found for "${query}".`
            : "No products found in your store.",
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
    setLoading(true);
    try {
      const data = await callAssistantApi({
        type: "delete_product",
        productId: product.id,
        confirmed: true,
      });

      if (!data.success) {
        appendMessage({
          role: "assistant",
          text: `Delete failed: ${data.error}`,
        });
      } else {
        appendMessage({
          role: "assistant",
          text: `Deleted "${data.title}".`,
        });
      }
    } finally {
      setLoading(false);
    }
  }

  function openQuickEdit(product: ShopifyProduct) {
    setEditingProduct(product);
    setEditTitle(product.title);
    setEditPrice(product.variants?.[0]?.price || "");
    setEditStatus(product.status || "active");
  }

  async function saveQuickEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingProduct) return;

    setLoading(true);
    try {
      const data = await callAssistantApi({
        type: "update_product",
        productId: editingProduct.id,
        updates: {
          title: editTitle.trim(),
          price: editPrice.trim() || undefined,
          status: editStatus,
        },
      });

      if (!data.success) {
        appendMessage({
          role: "assistant",
          text: `Update failed: ${data.error}`,
        });
      } else {
        appendMessage({
          role: "assistant",
          text: `Saved changes to "${data.product.title}" ($${
            data.product.variants?.[0]?.price || editPrice
          } • ${data.product.status}).`,
          products: [data.product],
        });
        setEditingProduct(null);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-[calc(100vh-110px)] bg-[#070b0a] text-zinc-100 px-4 py-8">
      <div className="max-w-4xl mx-auto flex flex-col gap-5">
        {/* Clean Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-medium text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-full mb-2">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              {STORE_DOMAIN}
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-white">
              Store AI Assistant
            </h1>
          </div>

          <div className="flex flex-wrap gap-2">
            {QUICK_PROMPTS.map((item) => (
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
        </div>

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

              {/* Product Cards with Inline Edit & Delete */}
              {m.products && m.products.length > 0 && (
                <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full max-w-2xl">
                  {m.products.map((p: ShopifyProduct) => {
                    const isEditing = editingProduct?.id === p.id;

                    if (isEditing) {
                      return (
                        <form
                          key={p.id}
                          onSubmit={saveQuickEdit}
                          className="rounded-xl border border-emerald-500/50 bg-[#0d1613] p-3 space-y-2.5 sm:col-span-2"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                              Editing #{p.id}
                            </span>
                            <button
                              type="button"
                              onClick={() => setEditingProduct(null)}
                              className="text-xs text-zinc-400 hover:text-white"
                            >
                              Cancel
                            </button>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            <input
                              type="text"
                              value={editTitle}
                              onChange={(e) => setEditTitle(e.target.value)}
                              placeholder="Product title"
                              className="rounded-lg bg-[#070b0a] border border-zinc-700 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                              required
                            />
                            <input
                              type="text"
                              value={editPrice}
                              onChange={(e) => setEditPrice(e.target.value)}
                              placeholder="Price"
                              className="rounded-lg bg-[#070b0a] border border-zinc-700 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                            />
                            <select
                              value={editStatus}
                              onChange={(e) =>
                                setEditStatus(
                                  e.target.value as
                                    | "active"
                                    | "draft"
                                    | "archived"
                                )
                              }
                              className="rounded-lg bg-[#070b0a] border border-zinc-700 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                            >
                              <option value="active">Active</option>
                              <option value="draft">Draft</option>
                              <option value="archived">Archived</option>
                            </select>
                          </div>

                          <div className="flex justify-end gap-2">
                            <button
                              type="submit"
                              disabled={loading}
                              className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold text-xs transition disabled:opacity-50"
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
                              ${p.variants?.[0]?.price || "0.00"} • #{p.id}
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

                        <div className="flex items-center gap-1.5 pt-2 border-t border-zinc-800/70">
                          <button
                            type="button"
                            onClick={() => handleCommand(`inspect ${p.id}`)}
                            className="px-2.5 py-1 rounded-lg bg-zinc-800/80 hover:bg-zinc-700 text-xs text-zinc-200 transition"
                          >
                            Details
                          </button>
                          <button
                            type="button"
                            onClick={() => openQuickEdit(p)}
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

              {/* Explicit Confirmation Card for Delete */}
              {m.pendingDelete && (
                <div className="mt-2.5 rounded-xl border border-rose-500/30 bg-rose-950/25 p-3 max-w-sm space-y-2.5">
                  <p className="text-xs text-rose-200">
                    This will permanently remove{" "}
                    <span className="font-semibold">
                      {m.pendingDelete.title}
                    </span>{" "}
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

        {/* Clean Composer */}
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
            placeholder="Message your store assistant..."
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