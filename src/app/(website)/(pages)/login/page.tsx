"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ADMIN_EMAIL, isAzibAdmin } from "../../../../lib/auth-role";

const DEFAULT_STORE_DOMAIN =
  process.env.NEXT_PUBLIC_SHOPIFY_STORE_DOMAIN ||
  "brotherhood-f5g25mtk.myshopify.com";

export default function LoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const isLoggedIn =
      localStorage.getItem("is_logged_in") === "true" ||
      localStorage.getItem("isLoggedIn") === "true";

    if (isLoggedIn) {
      router.replace("/ai-chatbot");
    }
  }, [router]);

  function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    const normalizedEmail = email.trim().toLowerCase();
    const trimmedPassword = password.trim();

    const rawUser = localStorage.getItem("user");

    if (!rawUser) {
      setError("No account found. Please register first.");
      return;
    }

    let parsedUser: {
      name?: string;
      email?: string;
      password?: string;
      storeDomain?: string;
    };

    try {
      parsedUser = JSON.parse(rawUser);
    } catch {
      setError("Stored account data is invalid. Please register again.");
      return;
    }

    const storedEmail = (parsedUser.email || "").trim().toLowerCase();
    const storedPassword = (parsedUser.password || "").trim();
    const storedName = (parsedUser.name || "").trim();

    if (storedEmail !== normalizedEmail || storedPassword !== trimmedPassword) {
      setError("Invalid email or password.");
      return;
    }

    const isAdminUser =
      normalizedEmail === ADMIN_EMAIL.toLowerCase() ||
      isAzibAdmin({ name: storedName, email: storedEmail });
    const resolvedDomain =
      (parsedUser.storeDomain || "").trim() || DEFAULT_STORE_DOMAIN;

    localStorage.setItem(
      "user",
      JSON.stringify({
        name: storedName || (isAdminUser ? "Azib Butt" : "User"),
        email: storedEmail,
        password: storedPassword,
        storeDomain: resolvedDomain,
        role: isAdminUser ? "admin" : "customer",
      })
    );
    localStorage.setItem("is_logged_in", "true");
    localStorage.setItem("isLoggedIn", "true");
    localStorage.setItem("is_admin", isAdminUser ? "true" : "false");
    localStorage.setItem(
      "user_name",
      storedName || (isAdminUser ? "Azib Butt" : "User")
    );
    localStorage.setItem("user_email", storedEmail);
    window.dispatchEvent(new Event("storage"));

    router.push("/ai-chatbot");
  }

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-12 bg-[#070b0a] text-zinc-100">
      <div className="max-w-md w-full bg-[#0c1210] border border-zinc-800 p-8 rounded-2xl shadow-xl space-y-6">
        <div className="text-center space-y-1">
          <h1 className="text-2xl font-bold text-white">Sign In</h1>
          <p className="text-xs text-zinc-400">
            Enter your email and password to access your account
          </p>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 px-3.5 py-2.5 text-xs text-rose-200 text-center">
            {error}
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1">
              Email Address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              
              className="w-full rounded-xl bg-[#070b0a] border border-zinc-800 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1">
              Password
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl bg-[#070b0a] border border-zinc-800 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
            />
          </div>

          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold text-sm transition"
          >
            Sign In
          </button>
        </form>

        <p className="text-center text-xs text-zinc-400">
          Don&apos;t have an account?{" "}
          <Link
            href="/register"
            className="text-emerald-400 hover:underline font-medium"
          >
            Create account
          </Link>
        </p>
      </div>
    </div>
  );
}