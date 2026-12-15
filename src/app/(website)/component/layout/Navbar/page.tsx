"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { isAzibAdmin } from "../../../../../lib/auth-role";

const PUBLIC_LINKS = [
  { href: "/about", label: "About" },
  { href: "/pricing", label: "Pricing" },
  { href: "/contact", label: "Contact" },
];

const ADMIN_TOOLBAR = [
  { href: "/catalog", label: "Catalog" },
  { href: "/orders", label: "Orders" },
  { href: "/create-product", label: "+ Create Product" },
  { href: "/keywords", label: "Keywords" },
  { href: "/analytics", label: "Analytics" },
  { href: "/reviews", label: "Reviews AI" },
  { href: "/customers", label: "Customers RFM" },
  { href: "/competitors", label: "Competitors" },
  { href: "/forecast", label: "Forecast" },
  { href: "/advisor", label: "AI Advisor" },
  { href: "/Table", label: "Store Management" },
];

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();

  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [userName, setUserName] = useState("");

  useEffect(() => {
    const syncAuthState = () => {
      try {
        const token = localStorage.getItem("token");
        const logged =
          Boolean(token) &&
          (localStorage.getItem("is_logged_in") === "true" ||
            localStorage.getItem("isLoggedIn") === "true");
        const name = localStorage.getItem("user_name") || "";
        const email = localStorage.getItem("user_email") || "";
        const adminFlag = localStorage.getItem("is_admin") === "true";
        const rawUser = localStorage.getItem("user");

        let parsedUser: { name?: string; email?: string; role?: string } = {
          name,
          email,
        };

        if (rawUser) {
          try {
            const parsed = JSON.parse(rawUser);
            parsedUser = {
              name: parsed.name || name,
              email: parsed.email || email,
              role: parsed.role,
            };
          } catch {
            // keep fallback
          }
        }

        const adminCheck =
          logged &&
          (adminFlag || parsedUser.role === "admin" || isAzibAdmin(parsedUser));

        setIsLoggedIn(logged);
        setIsAdmin(adminCheck);
        setUserName(parsedUser.name || parsedUser.email || "");
      } catch {
        setIsLoggedIn(false);
        setIsAdmin(false);
        setUserName("");
      }
    };

    syncAuthState();
    window.addEventListener("storage", syncAuthState);
    window.addEventListener("auth-state-changed", syncAuthState);
    return () => {
      window.removeEventListener("storage", syncAuthState);
      window.removeEventListener("auth-state-changed", syncAuthState);
    };
  }, [pathname]);

  if (
    pathname === "/login" ||
    pathname === "/register" ||
    pathname === "/signup"
  ) {
    return null;
  }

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

  return (
    <header className="border-b border-white/[0.08] bg-[#070b0a] text-zinc-100">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
        <div className="flex items-center gap-6">
          <Link
            href={isLoggedIn ? "/" : "/login"}
            className="flex items-center gap-2 text-base font-bold tracking-tight text-white"
          >
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
            <span>ShopifyAI</span>
          </Link>

          <nav className="flex flex-wrap items-center gap-4 text-sm text-zinc-300">
            {isLoggedIn && (
              <Link href="/" className="hover:text-emerald-400">
                Home
              </Link>
            )}
            {isLoggedIn && (
              <Link href="/dashboard" className="hover:text-emerald-400">
                Dashboard
              </Link>
            )}
            {PUBLIC_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="hover:text-emerald-400"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            href="/ai-chatbot"
            className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20"
          >
            AI Chatbot
          </Link>

          {isLoggedIn ? (
            <>
              <Link
                href="/dashboard"
                className="rounded-lg border border-white/10 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-200"
              >
                {userName || "Account"}
                {isAdmin && (
                  <span className="ml-1.5 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                    ADMIN
                  </span>
                )}
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-medium text-white hover:bg-zinc-700 cursor-pointer"
              >
                Logout
              </button>
            </>
          ) : (
            <Link
              href="/login"
              className="rounded-lg bg-emerald-500 px-4 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-emerald-400"
            >
              Sign In
            </Link>
          )}
        </div>
      </div>

      {isLoggedIn && isAdmin && (
        <div className="border-t border-white/[0.06] bg-[#0b110f]">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-2 px-4 py-2 sm:px-6">
            {ADMIN_TOOLBAR.map((tool) => (
              <Link
                key={tool.href}
                href={tool.href}
                className="rounded-md border border-white/[0.07] bg-[#101815] px-2.5 py-1 text-xs text-zinc-300 hover:border-emerald-500/40 hover:text-emerald-300"
              >
                {tool.label}
              </Link>
            ))}
          </div>
        </div>
      )}
    </header>
  );
}