"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { api, ApiRequestError } from "@/lib/api";
import { setToken } from "@/lib/auth";
import type { CurrentUser } from "@/lib/types";
import AuthShell from "@/components/AuthShell";
import DemoButtons from "@/components/DemoButtons";

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const notice = params.get("notice");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const result = await api.post<{ token: string; user: CurrentUser }>("/auth/login", {
        email,
        password,
      });
      setToken(result.token);
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Login failed. Try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      eyebrow="2nd Home"
      title="Welcome back"
      subtitle="Log in to see this month's ledger."
    >
      {notice && (
        <div className="mb-5 rounded-card bg-turmeric-soft/40 border border-turmeric-deep/30 text-ink text-sm px-4 py-3">
          {notice}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="email" className="block text-sm font-medium text-ink mb-1.5">
            Email
          </label>
          <input
            id="email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-card border border-paper-line bg-white/60 px-3.5 py-2.5 text-ink placeholder:text-muted focus:border-teal outline-hidden"
            placeholder="you@mess.com"
          />
        </div>
        <div>
          <label htmlFor="password" className="block text-sm font-medium text-ink mb-1.5">
            Password
          </label>
          <input
            id="password"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-card border border-paper-line bg-white/60 px-3.5 py-2.5 text-ink placeholder:text-muted focus:border-teal outline-hidden"
            placeholder="••••••••"
          />
        </div>

        {error && <p className="text-brick text-sm">{error}</p>}

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-card bg-ink text-paper py-2.5 font-medium hover:bg-ink-soft transition-colors disabled:opacity-60"
        >
          {loading ? "Logging in…" : "Log in"}
        </button>
      </form>

      <DemoButtons />

      <p className="text-center text-sm text-muted mt-6">
        New to the mess?{" "}
        <Link href="/register" className="text-teal font-medium hover:underline">
          Register
        </Link>
      </p>
    </AuthShell>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}
