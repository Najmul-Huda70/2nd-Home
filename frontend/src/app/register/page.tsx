"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, ApiRequestError } from "@/lib/api";
import { setToken } from "@/lib/auth";
import AuthShell from "@/components/AuthShell";
import DemoButtons from "@/components/DemoButtons";

type RegisterMode = "CREATE_MESS" | "JOIN_MESS";

interface RegisterResponse {
  mode: RegisterMode;
  token: string | null;
}

export default function RegisterPage() {
  const router = useRouter();
  const [mode, setMode] = useState<RegisterMode>("CREATE_MESS");
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    messName: "",
    inviteCode: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const payload =
        mode === "CREATE_MESS"
          ? {
              mode,
              name: form.name,
              email: form.email,
              password: form.password,
              messName: form.messName,
            }
          : {
              mode,
              name: form.name,
              email: form.email,
              password: form.password,
              inviteCode: form.inviteCode,
            };

      const res = await api.post<RegisterResponse>("/auth/register", payload);
      if (res.token) {
        setToken(res.token);
        router.push("/dashboard");
        return;
      }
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
      title={mode === "CREATE_MESS" ? "Start a new mess" : "Join an existing mess"}
      subtitle={
        mode === "CREATE_MESS"
          ? "Create your mess workspace and get an invite code for members."
          : "Enter your mess invite code and wait for the Manager to approve you."
      }
    >
      <div className="grid grid-cols-2 gap-2 p-1 rounded-card bg-paper-line/50 mb-5">
        <button
          type="button"
          onClick={() => {
            setMode("CREATE_MESS");
            setError(null);
          }}
          className={`rounded-card py-2 text-sm font-medium transition-colors ${
            mode === "CREATE_MESS"
              ? "bg-white text-ink shadow-xs"
              : "text-muted hover:text-ink"
          }`}
        >
          Create a mess
        </button>
        <button
          type="button"
          onClick={() => {
            setMode("JOIN_MESS");
            setError(null);
          }}
          className={`rounded-card py-2 text-sm font-medium transition-colors ${
            mode === "JOIN_MESS"
              ? "bg-white text-ink shadow-xs"
              : "text-muted hover:text-ink"
          }`}
        >
          Join a mess
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {mode === "CREATE_MESS" ? (
          <div>
            <label htmlFor="messName" className="block text-sm font-medium text-ink mb-1.5">
              Mess name
            </label>
            <input
              id="messName"
              required
              value={form.messName}
              onChange={(e) => setForm({ ...form, messName: e.target.value })}
              className="w-full rounded-card border border-paper-line bg-white/60 px-3.5 py-2.5 text-ink placeholder:text-muted focus:border-teal outline-hidden"
              placeholder="Green Villa Mess"
            />
          </div>
        ) : (
          <div>
            <label htmlFor="inviteCode" className="block text-sm font-medium text-ink mb-1.5">
              Mess invite code
            </label>
            <input
              id="inviteCode"
              required
              value={form.inviteCode}
              onChange={(e) => setForm({ ...form, inviteCode: e.target.value })}
              className="w-full rounded-card border border-paper-line bg-white/60 px-3.5 py-2.5 font-mono uppercase text-ink placeholder:text-muted focus:border-teal outline-hidden"
              placeholder="MESS-A1B2C3"
            />
          </div>
        )}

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
          {loading
            ? "Submitting…"
            : mode === "CREATE_MESS"
              ? "Create mess & continue"
              : "Request to join"}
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
