"use client";

import React, { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { isAzibAdmin } from "../../../lib/auth-role";

const ADMIN_ONLY_PATHS = [
  "/catalog",
  "/create-product",
  "/keywords",
  "/analytics",
  "/reviews",
  "/customers",
  "/competitors",
  "/forecast",
  "/advisor",
  "/Table",
];

export default function RouteGuard({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [allowed, setAllowed] = useState(false);

  useEffect(() => {
    const publicAuthRoutes = ["/login", "/register", "/signup"];
    if (publicAuthRoutes.includes(pathname)) {
      setAllowed(true);
      return;
    }

    const token = localStorage.getItem("token");
    const logged =
      Boolean(token) &&
      (localStorage.getItem("is_logged_in") === "true" ||
        localStorage.getItem("isLoggedIn") === "true");

    if (!logged) {
      router.replace("/login");
      return;
    }

    const rawUser = localStorage.getItem("user");
    const adminFlag = localStorage.getItem("is_admin") === "true";
    let parsedUser: { role?: string; email?: string; name?: string } = {};
    if (rawUser) {
      try {
        parsedUser = JSON.parse(rawUser);
      } catch {}
    }

    const isAdmin =
      adminFlag || parsedUser.role === "admin" || isAzibAdmin(parsedUser);

    const needsAdmin = ADMIN_ONLY_PATHS.some(
      (p) => pathname === p || pathname.startsWith(`${p}/`)
    );

    if (needsAdmin && !isAdmin) {
      router.replace("/dashboard");
      return;
    }

    setAllowed(true);
  }, [pathname, router]);

  if (!allowed) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-sm text-zinc-400">
        Verifying session...
      </div>
    );
  }

  return <>{children}</>;
}