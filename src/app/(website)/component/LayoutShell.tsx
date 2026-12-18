"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Navbar from "../../../app/(website)/component/layout/Navbar/page";
import Footer from "../../../app/(website)/component/layout/Footer/page";

interface StoredUser {
  name?: string;
  email?: string;
  role?: string;
}

const ADMIN_SIDEBAR = [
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

const CUSTOMER_SIDEBAR = [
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

export default function LayoutShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  const isAuthPage =
    pathname === "/login" || pathname === "/register" || pathname === "/signup";

  useEffect(() => {
    const syncLayout = () => {
      if (isAuthPage) {
        setIsLoggedIn(false);
        setIsAdmin(false);
        return;
      }
      try {
        const token = localStorage.getItem("token");
        const logged =
          Boolean(token) &&
          (localStorage.getItem("is_logged_in") === "true" ||
            localStorage.getItem("isLoggedIn") === "true");
        const rawUser = localStorage.getItem("user");
        const adminFlag = localStorage.getItem("is_admin") === "true";
        let parsed: StoredUser = {};
        if (rawUser) {
          try {
            parsed = JSON.parse(rawUser) as StoredUser;
          } catch {
            parsed = {};
          }
        }
        setIsLoggedIn(logged);
        setIsAdmin(logged && detectAdmin(parsed, adminFlag));
      } catch {
        setIsLoggedIn(false);
        setIsAdmin(false);
      }
    };

    syncLayout();
    window.addEventListener("storage", syncLayout);
    window.addEventListener("auth-state-changed", syncLayout);
    return () => {
      window.removeEventListener("storage", syncLayout);
      window.removeEventListener("auth-state-changed", syncLayout);
    };
  }, [pathname, isAuthPage]);

  const sidebarItems = isAdmin ? ADMIN_SIDEBAR : CUSTOMER_SIDEBAR;

  return (
    <div className="min-h-screen flex flex-col bg-[#070b0a] text-slate-100">
      <Navbar />
      <div className="flex flex-1 min-w-0">
        {isLoggedIn && !isAuthPage && (
          <aside className="hidden lg:flex w-56 shrink-0 flex-col border-r border-white/10 bg-[#090e0c] p-3">
            <p className="mb-2 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
              {isAdmin ? "Workspace Tools" : "Menu"}
            </p>
            <nav className="space-y-1">
              {sidebarItems.map((item) => {
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`block rounded-lg px-3 py-2 text-xs transition ${
                      active
                        ? "bg-emerald-500/15 font-semibold text-emerald-300 border border-emerald-500/30"
                        : "text-zinc-300 hover:bg-white/5 hover:text-white"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </aside>
        )}
        <div className="flex min-w-0 flex-1 flex-col">
          <main className="min-w-0 flex-1">{children}</main>
          <Footer />
        </div>
      </div>
    </div>
  );
}