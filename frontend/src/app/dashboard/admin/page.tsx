"use client";

import { useEffect, useState } from "react";
import { api, ApiRequestError } from "@/lib/api";
import StatCard from "@/components/StatCard";
import type { AdminOverview } from "@/lib/types";

export default function PlatformAdminPage() {
  const [data, setData] = useState<AdminOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  function load() {
    setLoading(true);
    api
      .get<AdminOverview>("/admin/overview")
      .then(setData)
      .catch((err) => {
        setError(err instanceof ApiRequestError ? err.message : "Failed to load admin overview.");
      })
      .finally(() => setLoading(false));
  }

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(load, []);

  async function decidePayment(id: string, decision: "APPROVED" | "REJECTED") {
    setError(null);
    try {
      await api.patch(`/admin/payments/${id}`, { decision });
      load();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Failed to update payment.");
    }
  }

  return (
    <div>
      <div className="mb-8">
        <p className="text-xs uppercase tracking-widest text-muted mb-1">Platform Admin</p>
        <h1 className="font-display text-3xl text-ink">SaaS overview</h1>
      </div>

      {error && (
        <div className="mb-6 rounded-card bg-brick-soft/40 border border-brick/30 text-ink text-sm px-4 py-3">
          {error}
        </div>
      )}

      {loading || !data ? (
        <p className="text-muted text-sm">Loading platform metrics…</p>
      ) : (
        <>
          <div className="ledger-card p-6 mb-6">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <StatCard label="Total Messes" value={data.stats.totalMesses.toString()} />
              <StatCard label="Total Users" value={data.stats.totalUsers.toString()} />
              <StatCard
                label="Approved Users"
                value={data.stats.approvedUsers.toString()}
                tone="positive"
              />
              <StatCard label="Pending Requests" value={data.stats.pendingUsers.toString()} />
            </div>
          </div>

          <div className="ledger-card overflow-hidden mb-6">
            <p className="text-xs uppercase tracking-widest text-muted px-6 pt-5 pb-3">
              Payment verification queue
            </p>
            {data.payments.length === 0 ? (
              <p className="px-6 pb-5 text-sm text-muted">No payment requests yet.</p>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-muted border-b border-paper-line">
                    <th className="px-6 py-2.5 font-medium">Mess</th>
                    <th className="px-3 py-2.5 font-medium">Method</th>
                    <th className="px-3 py-2.5 font-medium">Reference</th>
                    <th className="px-3 py-2.5 font-medium text-right">Amount</th>
                    <th className="px-6 py-2.5 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {data.payments.map((p) => (
                    <tr key={p.id} className="border-b border-paper-line last:border-0">
                      <td className="px-6 py-3 font-medium text-ink">
                        {p.mess?.name || p.messId}
                      </td>
                      <td className="px-3 py-3">{p.method}</td>
                      <td className="px-3 py-3 font-mono text-xs font-semibold text-teal-deep">
                        {p.referenceCode || p.transactionId || "—"}
                      </td>
                      <td className="px-3 py-3 text-right font-mono">
                        ৳{p.amount} ({p.months}m)
                      </td>
                      <td className="px-6 py-3 text-right space-x-3">
                        {p.status === "PENDING" ? (
                          <>
                            <button
                              onClick={() => decidePayment(p.id, "APPROVED")}
                              className="text-sm font-medium text-teal-deep hover:underline"
                            >
                              Approve
                            </button>
                            <button
                              onClick={() => decidePayment(p.id, "REJECTED")}
                              className="text-sm font-medium text-brick hover:underline"
                            >
                              Reject
                            </button>
                          </>
                        ) : (
                          <span
                            className={
                              p.status === "APPROVED"
                                ? "text-teal-deep font-medium"
                                : "text-brick font-medium"
                            }
                          >
                            {p.status}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div className="ledger-card overflow-hidden">
            <p className="text-xs uppercase tracking-widest text-muted px-6 pt-5 pb-3">
              Registered messes
            </p>
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-muted border-b border-paper-line">
                  <th className="px-6 py-2.5 font-medium">Mess</th>
                  <th className="px-3 py-2.5 font-medium">Plan</th>
                  <th className="px-3 py-2.5 font-medium">Invite Code</th>
                  <th className="px-3 py-2.5 font-medium text-right">Users</th>
                  <th className="px-6 py-2.5 font-medium text-right">Meals</th>
                </tr>
              </thead>
              <tbody>
                {data.messes.map((m) => (
                  <tr key={m.id} className="border-b border-paper-line last:border-0">
                    <td className="px-6 py-3 font-medium text-ink">
                      {m.name}
                      {m.isDemo && <span className="ml-2 text-xs text-muted">(demo)</span>}
                    </td>
                    <td className="px-3 py-3 font-mono text-xs">{m.plan}</td>
                    <td className="px-3 py-3 font-mono text-xs text-muted">{m.inviteCode}</td>
                    <td className="px-3 py-3 text-right font-mono">{m._count.users}</td>
                    <td className="px-6 py-3 text-right font-mono">{m._count.meals}</td>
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
