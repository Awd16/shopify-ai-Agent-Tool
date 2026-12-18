"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

interface UserInfo {
  name?: string;
  email?: string;
  contactNo?: string;
  role?: string;
}

interface DashboardModule {
  href: string;
  title: string;
  desc: string;
  badge?: string;
}

const ADMIN_MODULES: DashboardModule[] = [
  {
    href: "/Table",
    title: "Store Management (4 Tables)",
    desc: "Products, Inventory, Orders, and Discounts/Suppliers persisted in MongoDB Atlas.",
    badge: "CRUD",
  },
  {
    href: "/catalog",
    title: "Catalog",
    desc: "Browse and manage live Shopify products and variants.",
  },
  {
    href: "/orders",
    title: "Orders",
    desc: "Track fulfillment, payment status, and order history.",
  },
  {
    href: "/create-product",
    title: "+ Create Product",
    desc: "Publish new listings directly to your connected store.",
  },
  {
    href: "/analytics",
    title: "Analytics",
    desc: "Sales trends, conversion funnels, and revenue snapshots.",
  },
  {
    href: "/keywords",
    title: "Keywords",
    desc: "Search terms and merchandising opportunities.",
  },
  {
    href: "/customers",
    title: "Customers RFM",
    desc: "Segment repeat buyers, VIPs, and churn risks.",
  },
  {
    href: "/reviews",
    title: "Reviews AI",
    desc: "Summarize sentiment and draft responses.",
  },
  {
    href: "/competitors",
    title: "Competitors",
    desc: "Monitor positioning and pricing shifts.",
  },
  {
    href: "/forecast",
    title: "Forecast",
    desc: "Demand projections and restock timing.",
  },
  {
    href: "/advisor",
    title: "AI Advisor",
    desc: "Actionable store recommendations from your data.",
  },
];

const CUSTOMER_MODULES: DashboardModule[] = [
  {
    href: "/orders",
    title: "My Orders",
    desc: "Check order status, totals, and delivery updates.",
  },
  {
    href: "/ai-chatbot",
    title: "AI Shopping Assistant",
    desc: "Ask questions about products, sizing, or policies.",
  },
];



function detectAdmin(user: UserInfo, adminFlag: boolean): boolean {
  if (adminFlag || user.role === "admin") return true;
  const email = (user.email || "").toLowerCase();
  const name = (user.name || "").toLowerCase();
  return email.includes("azib") || name.includes("azib butt");
}

export default function DashboardPage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<UserInfo | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      router.replace("/login");
      return;
    }

    let parsed: UserInfo = {};
    try {
      const raw = localStorage.getItem("user");
      if (raw) parsed = JSON.parse(raw) as UserInfo;
    } catch {
      parsed = {};
    }

    const resolvedUser: UserInfo = {
      name: parsed.name || localStorage.getItem("user_name") || "User",
      email: parsed.email || localStorage.getItem("user_email") || "",
      contactNo: parsed.contactNo || "",
      role: parsed.role,
    };

    const adminFlag = localStorage.getItem("is_admin") === "true";
    const admin = detectAdmin(resolvedUser, adminFlag);

    setUser({ ...resolvedUser, role: admin ? "admin" : "customer" });
    setIsAdmin(admin);
    setReady(true);
  }, [router]);

  async function handleLogout() {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // Ignore network errors during logout
    }
    [
      "token",
      "user",
      "auth_user",
      "is_logged_in",
      "isLoggedIn",
      "is_admin",
      "user_name",
      "user_email",
    ].forEach((k) => localStorage.removeItem(k));
    window.dispatchEvent(new Event("auth-state-changed"));
    router.replace("/login");
  }

  if (!ready) {
    return (
      <main className="mx-auto flex min-h-[60vh] max-w-6xl items-center justify-center px-4 text-sm text-zinc-400">
        Loading workspace...
      </main>
    );
  }

  const modules: DashboardModule[] = isAdmin ? ADMIN_MODULES : CUSTOMER_MODULES;

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-8 text-zinc-100">
      <section className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-[#0c1210] p-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2.5">
            <span
              className={`rounded-md px-2 py-0.5 text-[11px] font-semibold uppercase ${
                isAdmin
                  ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                  : "bg-sky-500/15 text-sky-300 border border-sky-500/30"
              }`}
            >
              {isAdmin ? "Admin" : "Customer"}
            </span>
            <span className="text-xs text-zinc-400">
              brotherhood-f5g25mtk.myshopify.com
            </span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Dashboard
          </h1>
          <p className="text-sm text-zinc-400">
            {user?.name} {user?.email ? `• ${user.email}` : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/ai-chatbot"
            className="rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400"
          >
            Open AI Chatbot
          </Link>
          {isAdmin && (
            <Link
              href="/Table"
              className="rounded-lg border border-white/15 bg-white/5 px-4 py-2 text-xs font-medium text-white hover:bg-white/10"
            >
              Store Management
            </Link>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="rounded-lg border border-white/10 bg-zinc-900 px-4 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800 cursor-pointer"
          >
            Logout
          </button>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-white/10 bg-[#0c1210] p-4">
          <p className="text-xs text-zinc-400">Account Name</p>
          <p className="mt-1 text-sm font-semibold text-white">
            {user?.name || "—"}
          </p>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#0c1210] p-4">
          <p className="text-xs text-zinc-400">Contact</p>
          <p className="mt-1 text-sm font-semibold text-white">
            {user?.contactNo || user?.email || "—"}
          </p>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#0c1210] p-4">
          <p className="text-xs text-zinc-400">Access Tier</p>
          <p className="mt-1 text-sm font-semibold text-emerald-300">
            {isAdmin ? "Full Store & AI Suite" : "Customer Portal"}
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="space-y-3 lg:col-span-9">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-white">
              {isAdmin ? "Store & AI Modules" : "Available Tools"}
            </h2>
            <span className="text-xs text-zinc-400">
              {modules.length} modules
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {modules.map((mod) => (
              <Link
                key={mod.href}
                href={mod.href}
                className="group rounded-2xl border border-white/10 bg-[#0c1210] p-5 transition hover:border-emerald-500/40 hover:bg-[#101815]"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-white group-hover:text-emerald-300">
                    {mod.title}
                  </h3>
                  {mod.badge && (
                    <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                      {mod.badge}
                    </span>
                  )}
                </div>
                <p className="mt-2 text-xs leading-relaxed text-zinc-400">
                  {mod.desc}
                </p>
              </Link>
            ))}
          </div>
        </section>

        

            <div className="space-y-1.5">
             
        
            </div>
          </div>
      
    
    </main>
  );
}
