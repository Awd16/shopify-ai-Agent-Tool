"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { isAzibAdmin, STORE_DOMAIN } from "../../lib/auth-role";

interface SessionUser {
  id?: string;
  name?: string;
  contactNo?: string;
  email?: string;
  role?: "admin" | "user";
}

function isTokenValid(token: string | null): boolean {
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

export default function DashboardPage() {
  const router = useRouter();
  const [authorized, setAuthorized] = useState(false);
  const [user, setUser] = useState<SessionUser | null>(null);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!isTokenValid(token)) {
      localStorage.removeItem("token");
      localStorage.removeItem("is_logged_in");
      router.replace("/login");
      return;
    }

    try {
      const rawUser =
        localStorage.getItem("user") || localStorage.getItem("auth_user");
      if (rawUser) {
        setUser(JSON.parse(rawUser) as SessionUser);
      }
    } catch {
      setUser(null);
    }

    setAuthorized(true);
  }, [router]);

  function handleLogout() {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    localStorage.removeItem("auth_user");
    localStorage.removeItem("is_logged_in");
    localStorage.removeItem("isLoggedIn");
    localStorage.removeItem("is_admin");
    localStorage.removeItem("user_name");
    localStorage.removeItem("user_email");
    window.dispatchEvent(new Event("auth-state-changed"));
    router.replace("/login");
  }

  if (!authorized) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-[#070b0a] text-zinc-400 text-sm">
        Checking authentication...
      </main>
    );
  }

  const isAdmin = user?.role === "admin" || isAzibAdmin(user);

  return (
    <main className="min-h-screen bg-[#070b0a] text-zinc-100 px-4 py-10">
      <div className="mx-auto max-w-4xl rounded-2xl border border-zinc-800 bg-[#0c1210] p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="inline-block rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-300 uppercase">
              {isAdmin ? "admin" : "user"}
            </span>
            <h1 className="mt-1 text-2xl font-bold text-white">Dashboard</h1>
            <p className="text-sm text-zinc-400">
              {user?.name || "Authenticated User"} ({user?.email || ""})
            </p>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="rounded-lg border border-zinc-700 bg-zinc-800 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-700 cursor-pointer"
          >
            Logout
          </button>
        </div>

        <div className="rounded-xl border border-zinc-800 bg-[#070b0a] p-4 text-sm space-y-1">
          <div>
            <span className="text-zinc-400">Name:</span> {user?.name || "-"}
          </div>
          <div>
            <span className="text-zinc-400">Contact No:</span>{" "}
            {user?.contactNo || "-"}
          </div>
          <div>
            <span className="text-zinc-400">Email:</span> {user?.email || "-"}
          </div>
          <div>
            <span className="text-zinc-400">Role:</span>{" "}
            {isAdmin ? "admin" : "user"}
          </div>
        </div>

        {isAdmin ? (
          <section className="rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-5 space-y-4">
            <div>
              <h2 className="text-lg font-semibold text-emerald-300">
                Admin Store Details
              </h2>
              <p className="text-xs text-zinc-300">
                Connected Store: <span className="font-mono">{STORE_DOMAIN}</span>
              </p>
              <p className="text-xs text-zinc-400 mt-1">
                Full store management access: products, orders, analytics,
                keywords, and admin AI assistant controls.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <Link
                href="/ai-chatbot"
                className="rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400"
              >
                Open Store Assistant (Admin)
              </Link>
              <Link
                href="/create-product"
                className="rounded-lg border border-zinc-700 bg-zinc-800 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-700"
              >
                + Create Product
              </Link>
              <Link
                href="/analytics"
                className="rounded-lg border border-zinc-700 bg-zinc-800 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-700"
              >
                Analytics
              </Link>
            </div>
          </section>
        ) : (
          <section className="rounded-xl border border-zinc-800 bg-[#070b0a] p-5 space-y-4">
            <div>
              <h2 className="text-lg font-semibold text-white">
                Customer Store Access
              </h2>
              <p className="text-xs text-zinc-300">
                Storefront: <span className="font-mono">{STORE_DOMAIN}</span>
              </p>
              <p className="text-xs text-zinc-400 mt-1">
                Limited shopping access: you can use AI Chatbot to browse
                products and place orders, or view About, Pricing, and Contact.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <Link
                href="/ai-chatbot"
                className="rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400"
              >
                Shop &amp; Place Order (AI Chatbot)
              </Link>
              <Link
                href="/about"
                className="rounded-lg border border-zinc-700 bg-zinc-800 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-700"
              >
                About
              </Link>
              <Link
                href="/pricing"
                className="rounded-lg border border-zinc-700 bg-zinc-800 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-700"
              >
                Pricing
              </Link>
              <Link
                href="/contact"
                className="rounded-lg border border-zinc-700 bg-zinc-800 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-700"
              >
                Contact
              </Link>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}