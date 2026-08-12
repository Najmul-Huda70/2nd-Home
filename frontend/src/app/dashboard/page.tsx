"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useCurrentUser } from "@/components/CurrentUserContext";
import StatCard from "@/components/StatCard";
import type { MessSummary, PendingRequest } from "@/lib/types";

function currentMonth() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function money(n: number) {
  return `৳${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default function OverviewPage() {
  const { user } = useCurrentUser();
  const [month, setMonth] = useState(currentMonth());
  const [summary, setSummary] = useState<MessSummary | null>(null);
  const [pending, setPending] = useState<PendingRequest[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // setLoading(true) before an async fetch is the intended loading-state
    // pattern here, not a cascading-render bug.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    api
      .get<MessSummary>(`/summary?month=${month}`)
      .then(setSummary)
      .finally(() => setLoading(false));
  }, [month]);

  useEffect(() => {
    if (user?.role === "MANAGER") {
      api.get<PendingRequest[]>("/users/pending").then(setPending).catch(() => {});
    }
  }, [user]);

  const myRow = summary?.perMember.find((m) => m.userId === user?.id);

  return (
    <div>
      <div className="flex items-start justify-between mb-8">
        <div>
          <p className="text-xs uppercase tracking-widest text-muted mb-1">Overview</p>
          <h1 className="font-display text-3xl text-ink">
            {user ? `Good to see you, ${user.name.split(" ")[0]}` : "Overview"}
          </h1>
        </div>
        <input
          type="month"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          className="rounded-card border border-paper-line bg-white/70 px-3 py-2 text-sm text-ink font-mono"
        />
      </div>

      {user?.role === "MANAGER" && pending.length > 0 && (
        <div className="mb-6 rounded-card bg-turmeric-soft/40 border border-turmeric-deep/30 px-5 py-3.5 flex items-center justify-between">
          <p className="text-sm text-ink">
            <strong>{pending.length}</strong> join request{pending.length > 1 ? "s" : ""}{" "}
            waiting on your approval.
          </p>
          <a href="/dashboard/members" className="text-sm font-medium text-teal-deep hover:underline">
            Review →
          </a>
        </div>
      )}

      {loading || !summary ? (
        <p className="text-muted text-sm">Loading the ledger…</p>
      ) : (
        <>
          <div className="ledger-card p-6 mb-6">
            <p className="text-xs uppercase tracking-widest text-muted mb-4">
              This month, at a glance
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <StatCard label="Meal Rate" value={money(summary.mealRate)} hint="per meal" />
              <StatCard label="Total Meals" value={summary.totalMeals.toString()} hint="mess-wide" />
              <StatCard label="Total Expense" value={money(summary.totalExpense)} hint="this month" />
              <StatCard label="Members" value={summary.memberCount.toString()} hint="approved" />
            </div>
          </div>

          {myRow && (
            <div className="ledger-card p-6 mb-6">
              <p className="text-xs uppercase tracking-widest text-muted mb-4">Your ledger</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <StatCard label="Your Meals" value={myRow.meals.toString()} />
                <StatCard label="Your Cost" value={money(myRow.totalCost)} />
                <StatCard label="Your Deposit" value={money(myRow.deposit)} />
                <StatCard
                  label="Balance"
                  value={money(myRow.balance)}
                  tone={myRow.balance >= 0 ? "positive" : "negative"}
                  hint={myRow.balance >= 0 ? "in credit" : "due to mess"}
                />
              </div>
            </div>
          )}

          <div className="ledger-card overflow-hidden">
            <p className="text-xs uppercase tracking-widest text-muted px-6 pt-5 pb-3">
              Every member&apos;s balance
            </p>
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-muted border-b border-paper-line">
                  <th className="px-6 py-2.5 font-medium">Member</th>
                  <th className="px-3 py-2.5 font-medium text-right">Meals</th>
                  <th className="px-3 py-2.5 font-medium text-right">Cost</th>
                  <th className="px-3 py-2.5 font-medium text-right">Deposit</th>
                  <th className="px-6 py-2.5 font-medium text-right">Balance</th>
                </tr>
              </thead>
              <tbody className="font-mono">
                {summary.perMember.map((m) => (
                  <tr key={m.userId} className="border-b border-paper-line last:border-0">
                    <td className="px-6 py-3 font-body">{m.name}</td>
                    <td className="px-3 py-3 text-right">{m.meals}</td>
                    <td className="px-3 py-3 text-right">{money(m.totalCost)}</td>
                    <td className="px-3 py-3 text-right">{money(m.deposit)}</td>
                    <td
                      className={`px-6 py-3 text-right font-medium ${
                        m.balance >= 0 ? "text-teal-deep" : "text-brick"
                      }`}
                    >
                      {money(m.balance)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
