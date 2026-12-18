"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

interface StoredUser {
  name?: string;
  email?: string;
  role?: string;
}

const ADMIN_NAV = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/Table", label: "Store Management" },
  { href: "/catalog", label: "Catalog" },
  { href: "/orders", label: "Orders" },
  { href: "/create-product", label: "Create Product" },
  { href: "/analytics", label: "Analytics" },
  { href: "/keywords", label: "Keywords" },
  { href: "/customers", label: "Customers RFM" },
  { href: "/reviews", label: "Reviews AI" },
  { href: "/competitors", label: "Competitors" },
  { href: "/forecast", label: "Forecast" },
  { href: "/advisor", label: "AI Advisor" },
  { href: "/ai-chatbot", label: "AI Chatbot" },
];

const CUSTOMER_NAV = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/orders", label: "My Orders" },
  { href: "/ai-chatbot", label: "AI Chatbot" },
];

function detectAdmin(user: StoredUser, adminFlag: boolean): boolean {
  if (adminFlag || user.role === "admin") return true;
  const email = (user.email || "").toLowerCase();
  const name = (user.name || "").toLowerCase();
  return email.includes("azib") || name.includes("azib butt");
}

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();

  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [userName, setUserName] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const syncAuth = () => {
      try {
        const token = localStorage.getItem("token");
        const logged =
          Boolean(token) &&
          (localStorage.getItem("is_logged_in") === "true" ||
            localStorage.getItem("isLoggedIn") === "true");

        const rawUser = localStorage.getItem("user");
        const name = localStorage.getItem("user_name") || "";
        const email = localStorage.getItem("user_email") || "";
        const adminFlag = localStorage.getItem("is_admin") === "true";

        let parsed: StoredUser = { name, email };
        if (rawUser) {
          try {
            const p = JSON.parse(rawUser) as StoredUser;
            parsed = { name: p.name || name, email: p.email || email, role: p.role };
          } catch {
            // keep fallback
          }
        }

        setIsLoggedIn(logged);
        setIsAdmin(logged && detectAdmin(parsed, adminFlag));
        setUserName(parsed.name || parsed.email || "Account");
      } catch {
        setIsLoggedIn(false);
        setIsAdmin(false);
        setUserName("");
      }
    };

    syncAuth();
    setMobileOpen(false);
    window.addEventListener("storage", syncAuth);
    window.addEventListener("auth-state-changed", syncAuth);
    return () => {
      window.removeEventListener("storage", syncAuth);
      window.removeEventListener("auth-state-changed", syncAuth);
    };
  }, [pathname]);

  if (pathname === "/login" || pathname === "/register" || pathname === "/signup") {
    return null;
  }

  async function handleLogout() {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // ignore network error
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

  const navItems = isAdmin ? ADMIN_NAV : CUSTOMER_NAV;

  return (
    <>
      <header className="sticky top-0 z-40 h-14 border-b border-white/10 bg-[#070b0a]/95 backdrop-blur text-zinc-100">
        <div className="flex h-full items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            {isLoggedIn && (
              <button
                type="button"
                onClick={() => setMobileOpen((v) => !v)}
                className="lg:hidden rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-zinc-200 cursor-pointer"
              >
                Menu
              </button>
            )}
            <Link
              href={isLoggedIn ? "/dashboard" : "/login"}
              className="flex items-center gap-2 text-sm font-bold tracking-tight text-white"
            >
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              <span>ShopifyAI</span>
            </Link>
          </div>

          <div className="flex items-center gap-2.5">
            {isLoggedIn ? (
              <>
                <div className="hidden sm:flex items-center gap-2 rounded-lg border border-white/10 bg-[#0c1210] px-3 py-1 text-xs text-zinc-200">
                  <span className="max-w-[140px] truncate">{userName}</span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                      isAdmin
                        ? "bg-emerald-500/20 text-emerald-300"
                        : "bg-sky-500/20 text-sky-300"
                    }`}
                  >
                    {isAdmin ? "Admin" : "Customer"}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="rounded-lg border border-white/10 bg-zinc-900 px-3 py-1 text-xs font-medium text-zinc-200 hover:bg-zinc-800 cursor-pointer"
                >
                  Logout
                </button>
              </>
            ) : (
              <Link
                href="/login"
                className="rounded-lg bg-emerald-500 px-3.5 py-1 text-xs font-semibold text-zinc-950 hover:bg-emerald-400"
              >
                Sign In
              </Link>
            )}
          </div>
        </div>
      </header>

      {isLoggedIn && mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden bg-black/60">
          <aside className="flex h-full w-56 flex-col border-r border-white/10 bg-[#090e0c] p-3">
            <div className="mb-3 flex items-center justify-between px-1">
              <span className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                Navigation
              </span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="rounded border border-white/10 px-2 py-0.5 text-xs text-zinc-300 cursor-pointer"
              >
                Close
              </button>
            </div>
            <nav className="space-y-1 overflow-y-auto">
              {navItems.map((item) => {
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`block rounded-lg px-3 py-2 text-xs ${
                      active
                        ? "bg-emerald-500/15 font-semibold text-emerald-300"
                        : "text-zinc-300 hover:bg-white/5 hover:text-white"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </aside>
          <div className="flex-1" onClick={() => setMobileOpen(false)} />
        </div>
      )}
    </>
  );
}