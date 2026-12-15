"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { isAzibAdmin } from "../../lib/auth-role";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Please enter a valid email address.");
      return;
    }
    if (!password) {
      setError("Please enter your password.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          password,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data?.success || !data?.token) {
        setError(data?.error || "Invalid email or password.");
        return;
      }

      const normalizedUser = {
        id: String(data.user?.id || ""),
        name: String(data.user?.name || ""),
        contactNo: String(data.user?.contactNo || ""),
        email: String(data.user?.email || email.trim().toLowerCase()),
        role: data.user?.role === "admin" ? "admin" : "user",
      };

      const adminFlag =
        normalizedUser.role === "admin" || isAzibAdmin(normalizedUser);

      localStorage.setItem("token", String(data.token));
      localStorage.setItem("user", JSON.stringify(normalizedUser));
      localStorage.setItem("auth_user", JSON.stringify(normalizedUser));
      localStorage.setItem("is_logged_in", "true");
      localStorage.setItem("isLoggedIn", "true");
      localStorage.setItem("user_name", normalizedUser.name);
      localStorage.setItem("user_email", normalizedUser.email);
      localStorage.setItem("is_admin", adminFlag ? "true" : "false");

      window.dispatchEvent(new Event("auth-state-changed"));
      router.push("/dashboard");
    } catch {
      setError("Network error while logging in.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-[#070b0a] text-zinc-100 px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-[#0c1210] p-8 shadow-xl space-y-6">
        <div className="text-center space-y-1">
          <h1 className="text-2xl font-bold text-white">Login</h1>
          <p className="text-xs text-zinc-400">
            Sign in to save your JWT token and open your dashboard
          </p>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-950/40 px-3.5 py-2.5 text-xs text-rose-200 text-center">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1">
              Email Address
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              className="w-full rounded-xl bg-[#070b0a] border border-zinc-800 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1">
              Password
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl bg-[#070b0a] border border-zinc-800 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-zinc-950 font-semibold text-sm transition cursor-pointer"
          >
            {loading ? "Signing in..." : "Login"}
          </button>
        </form>

        <p className="text-center text-xs text-zinc-400">
          New user?{" "}
          <Link
            href="/register"
            className="text-emerald-400 hover:underline font-medium"
          >
            Register
          </Link>
        </p>
      </div>
    </main>
  );
}