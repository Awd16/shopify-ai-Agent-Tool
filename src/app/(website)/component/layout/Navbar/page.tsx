"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { isAzibAdmin } from "../../../../../lib/auth-role";

const PRIMARY_LINKS = [
  { href: "/", label: "Home" },
  { href: "/about", label: "About" },
  { href: "/pricing", label: "Pricing" },
  { href: "/contact", label: "Contact" },
];

const WORKSPACE_TOOLS = [
  { href: "/catalog", label: "Catalog" },
  { href: "/orders", label: "Orders" },
  { href: "/create-product", label: "+ Create Product", adminOnly: true },
  { href: "/keywords", label: "Keywords", adminOnly: true },
  { href: "/analytics", label: "Analytics", adminOnly: true },
  { href: "/reviews", label: "Reviews AI", adminOnly: true },
  { href: "/customers", label: "Customers RFM", adminOnly: true },
  { href: "/competitors", label: "Competitors", adminOnly: true },
  { href: "/forecast", label: "Forecast", adminOnly: true },
  { href: "/advisor", label: "AI Advisor", adminOnly: true },
];

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();

  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [userName, setUserName] = useState("");

  const syncAuthState = () => {
    try {
      const logged =
        localStorage.getItem("is_logged_in") === "true" ||
        localStorage.getItem("isLoggedIn") === "true";
      const rawUser = localStorage.getItem("user");
      const nameFallback = localStorage.getItem("user_name") || "";
      const emailFallback = localStorage.getItem("user_email") || "";

      let parsed: { name?: string; email?: string } = {
        name: nameFallback,
        email: emailFallback,
      };

      if (rawUser) {
        try {
          const u = JSON.parse(rawUser);
          parsed = {
            name: u.name || nameFallback,
            email: u.email || emailFallback,
          };
        } catch {
          // keep fallback
        }
      }

      const adminFlag = localStorage.getItem("is_admin") === "true";
      const adminVerified =
        logged && (adminFlag || isAzibAdmin(parsed));

      setIsLoggedIn(logged);
      setIsAdmin(adminVerified);
      setUserName(parsed.name || (adminVerified ? "Azib Butt" : ""));
    } catch {
      setIsLoggedIn(false);
      setIsAdmin(false);
      setUserName("");
    }
  };

  useEffect(() => {
    syncAuthState();
    window.addEventListener("storage", syncAuthState);
    return () => window.removeEventListener("storage", syncAuthState);
  }, [pathname]);

  function handleLogout() {
    localStorage.removeItem("is_logged_in");
    localStorage.removeItem("isLoggedIn");
    localStorage.removeItem("is_admin");
    localStorage.removeItem("user_name");
    localStorage.removeItem("user_email");
    window.dispatchEvent(new Event("storage"));
    syncAuthState();
    router.push("/login");
  }

  const visibleTools = WORKSPACE_TOOLS.filter(
    (tool) => !tool.adminOnly || isAdmin
  );

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#070b0a]/90 backdrop-blur-md">
      {/* Main Top Bar */}
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.7)]" />
          <span className="text-lg font-bold tracking-tight text-white">
            Shopify<span className="text-emerald-400">AI</span>
          </span>
        </Link>

        <nav className="hidden md:flex items-center gap-7 text-sm">
          {PRIMARY_LINKS.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`transition ${
                  active
                    ? "font-medium text-emerald-400"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-3">
          <Link
            href="/ai-chatbot"
            className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/20"
          >
            AI Chatbot
          </Link>

          {isLoggedIn ? (
            <div className="flex items-center gap-2.5">
              <span className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-white/[0.08] bg-[#0c1210] px-3 py-1.5 text-xs text-zinc-200">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                {userName || "Account"}
                {isAdmin && (
                  <span className="ml-1 rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
                    Admin
                  </span>
                )}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className="rounded-xl border border-white/[0.08] bg-[#0c1210] px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-rose-500/40 hover:text-rose-200"
              >
                Logout
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              className="rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400"
            >
              Sign In
            </Link>
          )}
        </div>
      </div>

      {/* Clean Secondary Tool Strip */}
      <div className="border-t border-white/[0.06] bg-[#0a0f0d]">
        <div className="mx-auto flex max-w-7xl items-center gap-2 overflow-x-auto px-4 py-2 sm:px-6">
          {visibleTools.map((tool) => {
            const active = pathname === tool.href;
            return (
              <Link
                key={tool.href}
                href={tool.href}
                className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                  active
                    ? "bg-emerald-500 text-zinc-950 font-semibold"
                    : "border border-white/[0.07] bg-[#0e1512] text-zinc-300 hover:border-emerald-500/30 hover:text-white"
                }`}
              >
                {tool.label}
              </Link>
            );
          })}
        </div>
      </div>
    </header>
  );
}