"use client";

import Link from "next/link";
import { useState } from "react";
import { api, ApiRequestError } from "@/lib/api";
import AuthShell from "@/components/AuthShell";
import DemoButtons from "@/components/DemoButtons";

export default function RegisterPage() {
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await api.post("/auth/register", form);
      setSuccess(true);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Registration failed.");
    } finally {
      setLoading(false);
    }
  }

  if (success) {
    return (
      <AuthShell
        eyebrow="2nd Home"
        title="Request sent"
        subtitle="One more step before you're in."
      >
        <div className="text-center py-4">
          <div className="w-12 h-12 rounded-full bg-turmeric-soft/50 border border-turmeric-deep/30 mx-auto mb-4 flex items-center justify-center text-turmeric-deep font-display text-2xl">
            ✓
          </div>
          <p className="text-ink">
            Your account is waiting on the Manager&apos;s approval. You&apos;ll be able to log in
            as soon as they accept your request.
          </p>
          <Link
            href="/login"
            className="inline-block mt-6 text-teal font-medium hover:underline"
          >
            Back to login
          </Link>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      eyebrow="2nd Home"
      title="Join the mess"
      subtitle="Register and wait for the Manager to approve you."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="name" className="block text-sm font-medium text-ink mb-1.5">
            Full name
          </label>
          <input
            id="name"
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="w-full rounded-card border border-paper-line bg-white/60 px-3.5 py-2.5 text-ink placeholder:text-muted focus:border-teal outline-hidden"
            placeholder="Rafi Ahmed"
          />
        </div>
        <div>
          <label htmlFor="email" className="block text-sm font-medium text-ink mb-1.5">
            Email
          </label>
          <input
            id="email"
            type="email"
            required
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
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
            minLength={6}
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            className="w-full rounded-card border border-paper-line bg-white/60 px-3.5 py-2.5 text-ink placeholder:text-muted focus:border-teal outline-hidden"
            placeholder="At least 6 characters"
          />
        </div>

        {error && <p className="text-brick text-sm">{error}</p>}

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-card bg-ink text-paper py-2.5 font-medium hover:bg-ink-soft transition-colors disabled:opacity-60"
        >
          {loading ? "Submitting…" : "Request to join"}
        </button>
      </form>

      <DemoButtons />

      <p className="text-center text-sm text-muted mt-6">
        Already approved?{" "}
        <Link href="/login" className="text-teal font-medium hover:underline">
          Log in
        </Link>
      </p>
    </AuthShell>
  );
}
