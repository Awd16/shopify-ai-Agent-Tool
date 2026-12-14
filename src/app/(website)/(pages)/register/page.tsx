"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ADMIN_EMAIL, isAzibAdmin } from "../../../../lib/auth-role";

const DEFAULT_STORE_DOMAIN =
  process.env.NEXT_PUBLIC_SHOPIFY_STORE_DOMAIN ||
  "brotherhood-f5g25mtk.myshopify.com";
export default function RegisterPage() {
  const router = useRouter();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");

  function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    setError("");

    const trimmedName = name.trim();
    const normalizedEmail = email.trim().toLowerCase();
    const trimmedPassword = password.trim();

    if (!trimmedName || !normalizedEmail || !trimmedPassword) {
      setError("Please fill in your full name, email address, and password.");
      return;
    }

    if (trimmedPassword.length < 6) {
      setError("Password must be at least 6 characters long.");
      return;
    }

    const isAdminUser =
      normalizedEmail === ADMIN_EMAIL.toLowerCase() ||
      isAzibAdmin({ name: trimmedName, email: normalizedEmail });
    const userRecord = {
      name: trimmedName,
      email: normalizedEmail,
      password: trimmedPassword,
      storeDomain: DEFAULT_STORE_DOMAIN,
      role: isAdminUser ? "admin" : "customer",
    };

    localStorage.setItem("user", JSON.stringify(userRecord));
    localStorage.setItem("is_admin", isAdminUser ? "true" : "false");
    localStorage.setItem("is_logged_in", "true");
    localStorage.setItem("isLoggedIn", "true");
    localStorage.setItem("user_name", trimmedName);
    localStorage.setItem("user_email", normalizedEmail);
    window.dispatchEvent(new Event("storage"));

    setMsg("Account created successfully! Opening your workspace...");

    setTimeout(() => {
      router.push("/ai-chatbot");
    }, 700);
  }

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-12 bg-[#070b0a] text-zinc-100">
      <div className="max-w-md w-full bg-[#0c1210] border border-zinc-800 p-8 rounded-2xl shadow-xl space-y-6">
        <div className="text-center space-y-1">
          <h1 className="text-2xl font-bold text-white">Create Account</h1>
          <p className="text-xs text-zinc-400">
            Register your account to sign in and use the assistant
          </p>
        </div>

        {msg && (
          <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/40 px-3.5 py-2.5 text-xs text-emerald-200 text-center">
            {msg}
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-950/40 px-3.5 py-2.5 text-xs text-rose-200 text-center">
            {error}
          </div>
        )}

        <form onSubmit={handleRegister} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1">
              Full Name
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              
              className="w-full rounded-xl bg-[#070b0a] border border-zinc-800 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
            />
          </div>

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
              placeholder="At least 6 characters"
              className="w-full rounded-xl bg-[#070b0a] border border-zinc-800 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
            />
          </div>

          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold text-sm transition"
          >
            Create Account
          </button>
        </form>

        <p className="text-center text-xs text-zinc-400">
          Already have an account?{" "}
          <Link
            href="/login"
            className="text-emerald-400 hover:underline font-medium"
          >
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}