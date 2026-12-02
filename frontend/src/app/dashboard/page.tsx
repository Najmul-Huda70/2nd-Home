"use client";

import { useEffect, useState } from "react";
import { api, ApiRequestError } from "@/lib/api";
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
  const [lockError, setLockError] = useState<string | null>(null);
  const [locking, setLocking] = useState(false);

  function loadSummary() {
    setLoading(true);
    api
      .get<MessSummary>(`/summary?month=${month}`)
      .then(setSummary)
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    // setLoading(true) before an async fetch is the intended loading-state
    // pattern here, not a cascading-render bug.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadSummary();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [month]);

  async function toggleMonthLock() {
    if (!summary) return;
    setLocking(true);
    setLockError(null);
    try {
      await api.post(summary.isClosed ? "/summary/reopen" : "/summary/close", { month });
      loadSummary();
    } catch (err) {
      setLockError(err instanceof ApiRequestError ? err.message : "Could not update month lock.");
    } finally {
      setLocking(false);
    }
  }

  function exportCsv() {
    if (!summary) return;
    const headers = [
      "Member",
      "Opening Balance",
      "Meals",
      "Meal Cost",
      "Shared Charge",
      "Total Cost",
      "Deposit",
      "Closing Balance",
    ];
    const rows = summary.perMember.map((m) => [
      `"${m.name.replace(/"/g, '""')}"`,
      m.openingBalance.toFixed(2),
      m.meals,
      m.mealCost.toFixed(2),
      m.sharedFixedCharge.toFixed(2),
      m.totalCost.toFixed(2),
      m.deposit.toFixed(2),
      m.balance.toFixed(2),
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `2nd-home-${month}-ledger.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  useEffect(() => {
    if (user?.role === "MANAGER") {
      api.get<PendingRequest[]>("/users/pending").then(setPending).catch(() => {});
    }
  }, [user]);

  const myRow = summary?.perMember.find((m) => m.userId === user?.id);

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4 mb-8">
        <div>
          <p className="text-xs uppercase tracking-widest text-muted mb-1">Overview</p>
          <h1 className="font-display text-3xl text-ink">
            {user ? `Good to see you, ${user.name.split(" ")[0]}` : "Overview"}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          {summary && (
            <>
              <button
                type="button"
                onClick={exportCsv}
                className="rounded-card border border-paper-line bg-white/70 px-3 py-2 text-sm text-ink hover:border-teal transition-colors"
              >
                Export CSV
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="rounded-card border border-paper-line bg-white/70 px-3 py-2 text-sm text-ink hover:border-teal transition-colors"
              >
                Print / PDF
              </button>
              {user?.role === "MANAGER" && (
                <button
                  type="button"
                  disabled={locking}
                  onClick={toggleMonthLock}
                  className={`rounded-card px-3 py-2 text-sm font-medium transition-colors disabled:opacity-60 ${
                    summary.isClosed
                      ? "border border-turmeric-deep/40 bg-turmeric-soft/50 text-ink"
                      : "bg-ink text-paper hover:bg-ink-soft"
                  }`}
                >
                  {locking
                    ? "Updating…"
                    : summary.isClosed
                      ? "Reopen month"
                      : "Lock month"}
                </button>
              )}
            </>
          )}
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="rounded-card border border-paper-line bg-white/70 px-3 py-2 text-sm text-ink font-mono"
          />
        </div>
      </div>

      {lockError && (
        <div className="mb-6 rounded-card bg-brick-soft/40 border border-brick/30 text-ink text-sm px-4 py-3">
          {lockError}
        </div>
      )}

      {summary?.isClosed && (
        <div className="mb-6 rounded-card bg-turmeric-soft/40 border border-turmeric-deep/30 px-5 py-3 text-sm text-ink">
          <strong>{month} is locked.</strong> Closing balances carry forward automatically to the
          next month.
        </div>
      )}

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
                  <th className="px-3 py-2.5 font-medium text-right">Opening</th>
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
                    <td className="px-3 py-3 text-right text-muted">{money(m.openingBalance)}</td>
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
