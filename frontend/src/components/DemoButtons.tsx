"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, ApiRequestError } from "@/lib/api";
import { setToken } from "@/lib/auth";
import type { CurrentUser } from "@/lib/types";

export default function DemoButtons() {
  const router = useRouter();
  const [loading, setLoading] = useState<"MANAGER" | "MEMBER" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleDemo(role: "MANAGER" | "MEMBER") {
    setLoading(role);
    setError(null);
    try {
      const result = await api.post<{ token: string; user: CurrentUser }>(
        "/auth/demo-login",
        { role }
      );
      setToken(result.token);
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof ApiRequestError
          ? err.message
          : "Couldn't start the demo. Try again."
      );
    } finally {
      setLoading(null);
    }
  }

  return (
    <div>
      <div className="flex items-center gap-3 my-6">
        <div className="ledger-rule flex-1" />
        <span className="text-xs uppercase tracking-widest text-muted whitespace-nowrap">
          or try it instantly
        </span>
        <div className="ledger-rule flex-1" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
        <button
          type="button"
          onClick={() => handleDemo("MANAGER")}
          disabled={loading !== null}
          className="rounded-card border border-teal bg-teal text-paper px-4 py-2.5 text-sm font-medium hover:bg-teal-deep transition-colors disabled:opacity-60"
        >
          {loading === "MANAGER" ? "Signing in…" : "Demo Manager"}
        </button>
        <button
          type="button"
          onClick={() => handleDemo("MEMBER")}
          disabled={loading !== null}
          className="rounded-card border border-turmeric-deep text-ink px-4 py-2.5 text-sm font-medium hover:bg-turmeric-soft/40 transition-colors disabled:opacity-60"
        >
          {loading === "MEMBER" ? "Signing in…" : "Demo Member"}
        </button>
      </div>

      {error && <p className="text-brick text-sm mt-3">{error}</p>}
    </div>
  );
}
