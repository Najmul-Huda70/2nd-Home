"use client";

import { useEffect, useState } from "react";
import { api, ApiRequestError } from "@/lib/api";
import StatCard from "@/components/StatCard";
import type { BillingOverview, PaymentMethod } from "@/lib/types";

export default function BillingPage() {
  const [data, setData] = useState<BillingOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    method: "BKASH" as PaymentMethod,
    senderNumber: "",
    transactionId: "",
    months: "1",
  });

  function load() {
    setLoading(true);
    api
      .get<BillingOverview>("/billing")
      .then(setData)
      .catch((err) => {
        setError(err instanceof ApiRequestError ? err.message : "Failed to load billing.");
      })
      .finally(() => setLoading(false));
  }

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(load, []);

  async function handleUpgrade(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      await api.post("/billing/upgrade", {
        method: form.method,
        senderNumber: form.senderNumber,
        transactionId: form.transactionId,
        months: Number(form.months),
      });
      setNotice("Payment submitted! Admin will verify your Transaction ID shortly.");
      setForm({ ...form, senderNumber: "", transactionId: "" });
      load();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Failed to submit payment.");
    } finally {
      setSubmitting(false);
    }
  }

  const totalAmount = Number(form.months) * (data?.monthlyPriceBdt ?? 199);

  return (
    <div>
      <div className="mb-8">
        <p className="text-xs uppercase tracking-widest text-muted mb-1">Billing &amp; Plan</p>
        <h1 className="font-display text-3xl text-ink">Subscription</h1>
      </div>

      {error && (
        <div className="mb-6 rounded-card bg-brick-soft/40 border border-brick/30 text-ink text-sm px-4 py-3">
          {error}
        </div>
      )}
      {notice && (
        <div className="mb-6 rounded-card bg-turmeric-soft/40 border border-turmeric-deep/30 text-ink text-sm px-4 py-3">
          {notice}
        </div>
      )}

      {loading || !data ? (
        <p className="text-muted text-sm">Loading plan details…</p>
      ) : (
        <>
          <div className="ledger-card p-6 mb-6">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              <StatCard
                label="Current Plan"
                value={data.plan}
                tone={data.plan === "PRO" ? "positive" : "default"}
                hint={
                  data.plan === "PRO" && data.proExpiresAt
                    ? `Expires ${data.proExpiresAt.slice(0, 10)}`
                    : "Free tier"
                }
              />
              <StatCard
                label="Approved Members"
                value={
                  data.memberLimit
                    ? `${data.approvedMembers} / ${data.memberLimit}`
                    : `${data.approvedMembers} / Unlimited`
                }
              />
              <StatCard
                label="Pro Rate"
                value={`৳${data.monthlyPriceBdt}/mo`}
                hint="Unlimited members"
              />
            </div>
          </div>

          <div className="ledger-card p-6 mb-6">
            <p className="text-xs uppercase tracking-widest text-muted mb-2">
              Upgrade / Extend Pro via bKash or Nagad
            </p>
            <p className="text-sm text-ink mb-5">
              Send Money <strong>৳{totalAmount}</strong> ({form.months} month
              {Number(form.months) > 1 ? "s" : ""}) via <strong>bKash / Nagad Personal</strong> and
              submit your sender number &amp; Transaction ID below.
            </p>

            <form
              onSubmit={handleUpgrade}
              className="grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
            >
              <div>
                <label className="block text-xs text-muted mb-1.5">Method</label>
                <select
                  value={form.method}
                  onChange={(e) => setForm({ ...form, method: e.target.value as PaymentMethod })}
                  className="w-full rounded-card border border-paper-line bg-white/70 px-3 py-2 text-sm"
                >
                  <option value="BKASH">bKash</option>
                  <option value="NAGAD">Nagad</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-muted mb-1.5">Months</label>
                <select
                  value={form.months}
                  onChange={(e) => setForm({ ...form, months: e.target.value })}
                  className="w-full rounded-card border border-paper-line bg-white/70 px-3 py-2 text-sm font-mono"
                >
                  <option value="1">1 mo (৳199)</option>
                  <option value="3">3 mos (৳597)</option>
                  <option value="6">6 mos (৳1,194)</option>
                  <option value="12">12 mos (৳2,388)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-muted mb-1.5">Sender Number</label>
                <input
                  required
                  value={form.senderNumber}
                  onChange={(e) => setForm({ ...form, senderNumber: e.target.value })}
                  placeholder="017XXXXXXXX"
                  className="w-full rounded-card border border-paper-line bg-white/70 px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs text-muted mb-1.5">Transaction ID</label>
                <input
                  required
                  value={form.transactionId}
                  onChange={(e) => setForm({ ...form, transactionId: e.target.value })}
                  placeholder="TRX9A8B7C"
                  className="w-full rounded-card border border-paper-line bg-white/70 px-3 py-2 text-sm font-mono uppercase"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-card bg-ink text-paper px-4 py-2 text-sm font-medium hover:bg-ink-soft transition-colors disabled:opacity-60"
              >
                {submitting ? "Submitting…" : "Submit Payment"}
              </button>
            </form>
          </div>

          <div className="ledger-card overflow-hidden">
            <p className="text-xs uppercase tracking-widest text-muted px-6 pt-5 pb-3">
              Payment history
            </p>
            {data.paymentRequests.length === 0 ? (
              <p className="px-6 pb-5 text-sm text-muted">No payment requests yet.</p>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-muted border-b border-paper-line">
                    <th className="px-6 py-2.5 font-medium">Date</th>
                    <th className="px-3 py-2.5 font-medium">Method</th>
                    <th className="px-3 py-2.5 font-medium">TrxID</th>
                    <th className="px-3 py-2.5 font-medium text-right">Amount</th>
                    <th className="px-6 py-2.5 font-medium text-right">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {data.paymentRequests.map((p) => (
                    <tr key={p.id} className="border-b border-paper-line last:border-0">
                      <td className="px-6 py-3 font-mono text-xs">{p.createdAt.slice(0, 10)}</td>
                      <td className="px-3 py-3">{p.method}</td>
                      <td className="px-3 py-3 font-mono text-xs">{p.transactionId}</td>
                      <td className="px-3 py-3 text-right font-mono">৳{p.amount}</td>
                      <td className="px-6 py-3 text-right font-medium">
                        <span
                          className={
                            p.status === "APPROVED"
                              ? "text-teal-deep"
                              : p.status === "REJECTED"
                                ? "text-brick"
                                : "text-turmeric-deep"
                          }
                        >
                          {p.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}
    </div>
  );
}
