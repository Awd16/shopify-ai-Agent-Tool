"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { isAzibAdmin } from "../../../lib/auth-role";

const MODULES = [
  {
    title: "AI Shopping & Store Assistant",
    tag: "Core Copilot",
    description:
      "Search products, enter delivery details, choose COD or Card checkout, and place orders cleanly.",
    href: "/ai-chatbot",
    cta: "Open AI Chatbot",
    adminOnly: false,
  },
  {
    title: "Product & Keyword Studio",
    tag: "Merchandising",
    description:
      "Create Shopify listings, research high-intent keywords, and keep catalog copy consistent.",
    href: "/create-product",
    cta: "Create Product",
    adminOnly: true,
  },
  {
    title: "Store Analytics & Forecasting",
    tag: "Intelligence",
    description:
      "Track revenue trends, customer RFM segments, competitor activity, and sales forecasts.",
    href: "/analytics",
    cta: "View Analytics",
    adminOnly: true,
  },
];

function hasValidToken(token: string | null): boolean {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  try {
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padLength = (4 - (base64.length % 4)) % 4;
    const payload = JSON.parse(atob(base64 + "=".repeat(padLength)));
    return (
      typeof payload?.exp === "number" &&
      payload.exp > Math.floor(Date.now() / 1000)
    );
  } catch {
    return false;
  }
}

export default function HomePage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [userName, setUserName] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    const sync = () => {
      const token = localStorage.getItem("token");
      if (!hasValidToken(token)) {
        localStorage.removeItem("token");
        localStorage.removeItem("is_logged_in");
        router.replace("/login");
        return;
      }

      try {
        const rawUser = localStorage.getItem("user");
        const name = localStorage.getItem("user_name") || "";
        const email = localStorage.getItem("user_email") || "";
        let parsed: { name?: string; email?: string; role?: string } = {
          name,
          email,
        };

        if (rawUser) {
          const u = JSON.parse(rawUser);
          parsed = {
            name: u.name || name,
            email: u.email || email,
            role: u.role,
          };
        }

        const logged =
          localStorage.getItem("is_logged_in") === "true" ||
          localStorage.getItem("isLoggedIn") === "true";
        const adminFlag = localStorage.getItem("is_admin") === "true";

        setUserName(parsed.name || parsed.email || "");
        setIsAdmin(logged && (adminFlag || isAzibAdmin(parsed)));
      } catch {
        setUserName("");
        setIsAdmin(false);
      }

      setReady(true);
    };

    sync();
    window.addEventListener("storage", sync);
    window.addEventListener("auth-state-changed", sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("auth-state-changed", sync);
    };
  }, [router]);

  if (!ready) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-[#080d0b] text-zinc-400 text-sm">
        Checking session...
      </main>
    );
  }

  const visibleModules = MODULES.filter((m) => !m.adminOnly || isAdmin);

  return (
    <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 space-y-10">
      <section className="rounded-2xl border border-white/[0.08] bg-gradient-to-br from-[#0e1814] via-[#0c1210] to-[#080d0b] p-6 sm:p-10 shadow-xl">
        <div className="max-w-3xl space-y-4">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            {userName
              ? `Welcome back, ${userName}${isAdmin ? " · Admin Workspace" : ""}`
              : "Shopify AI Commerce Suite"}
          </div>

          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Autonomous Store Operations &amp; AI Shopping Assistant
          </h1>

          <p className="text-sm leading-relaxed text-zinc-400 sm:text-base">
            Streamline storefront workflows with interactive AI product discovery,
            guided ordering, and role-protected merchant tools built on Next.js
            and the Shopify Admin API.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link
              href="/ai-chatbot"
              className="rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400"
            >
              Launch AI Assistant
            </Link>
            <Link
              href="/dashboard"
              className="rounded-xl border border-white/[0.1] bg-[#111916] px-5 py-2.5 text-sm font-medium text-zinc-200 transition hover:border-emerald-500/40 hover:text-white"
            >
              Open Dashboard
            </Link>
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-end justify-between border-b border-white/[0.07] pb-3">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-white">
              Platform Modules
            </h2>
            <p className="text-xs text-zinc-400">
              Focused tools tailored to your active role
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {visibleModules.map((mod) => (
            <div
              key={mod.title}
              className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#0c1210] p-6 transition hover:border-emerald-500/30"
            >
              <div className="space-y-2.5">
                <span className="inline-block rounded-md bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300">
                  {mod.tag}
                </span>
                <h3 className="text-base font-semibold text-white">
                  {mod.title}
                </h3>
                <p className="text-xs leading-relaxed text-zinc-400 sm:text-sm">
                  {mod.description}
                </p>
              </div>

              <div className="mt-6">
                <Link
                  href={mod.href}
                  className="inline-flex items-center rounded-xl border border-white/[0.1] bg-[#111916] px-4 py-2 text-xs font-semibold text-emerald-300 transition hover:border-emerald-500/40 hover:bg-emerald-500/10"
                >
                  {mod.cta} →
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}