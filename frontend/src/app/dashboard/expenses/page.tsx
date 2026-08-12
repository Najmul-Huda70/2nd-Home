"use client";

import { useEffect, useState } from "react";
import { api, ApiRequestError } from "@/lib/api";
import { useCurrentUser } from "@/components/CurrentUserContext";
import type { Expense, ExpenseType } from "@/lib/types";

const TYPES: { value: ExpenseType; label: string }[] = [
  { value: "BAZAAR", label: "Bazaar" },
  { value: "RENT", label: "House Rent" },
  { value: "UTILITY", label: "Utility Bill" },
  { value: "SALARY", label: "Chef Salary" },
  { value: "OTHER", label: "Other" },
];

function currentMonth() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}
function today() {
  return new Date().toISOString().slice(0, 10);
}
function money(n: number) {
  return `৳${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default function ExpensesPage() {
  const { user } = useCurrentUser();
  const isManager = user?.role === "MANAGER";

  const [month, setMonth] = useState(currentMonth());
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    type: "BAZAAR" as ExpenseType,
    amount: "",
    date: today(),
    description: "",
  });

  function load() {
    setLoading(true);
    api
      .get<Expense[]>(`/expenses?month=${month}`)
      .then(setExpenses)
      .finally(() => setLoading(false));
  }

  // load() sets the loading flag before an async fetch; this is the intended
  // loading-state pattern here, not a cascading-render bug.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(load, [month]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await api.post("/expenses", { ...form, amount: Number(form.amount) });
      setForm({ type: "BAZAAR", amount: "", date: today(), description: "" });
      load();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Couldn't save the expense.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    await api.delete(`/expenses/${id}`);
    load();
  }

  const total = expenses.reduce((sum, e) => sum + e.amount, 0);

  return (
    <div>
      <div className="flex items-start justify-between mb-8">
        <div>
          <p className="text-xs uppercase tracking-widest text-muted mb-1">Expenses</p>
          <h1 className="font-display text-3xl text-ink">Bazaar &amp; bills</h1>
        </div>
        <input
          type="month"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          className="rounded-card border border-paper-line bg-white/70 px-3 py-2 text-sm text-ink font-mono"
        />
      </div>

      {isManager && (
        <form
          onSubmit={handleSubmit}
          className="ledger-card p-6 mb-6 grid grid-cols-2 sm:grid-cols-5 gap-3 items-end"
        >
          <div>
            <label className="block text-xs text-muted mb-1.5">Type</label>
            <select
              value={form.type}
              onChange={(e) => setForm({ ...form, type: e.target.value as ExpenseType })}
              className="w-full rounded-card border border-paper-line bg-white/70 px-3 py-2 text-sm"
            >
              {TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-muted mb-1.5">Amount (৳)</label>
            <input
              type="number"
              min="0"
              step="0.01"
              required
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
              className="w-full rounded-card border border-paper-line bg-white/70 px-3 py-2 text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs text-muted mb-1.5">Date</label>
            <input
              type="date"
              value={form.date}
              onChange={(e) => setForm({ ...form, date: e.target.value })}
              className="w-full rounded-card border border-paper-line bg-white/70 px-3 py-2 text-sm font-mono"
            />
          </div>
          <div className="col-span-2 sm:col-span-1">
            <label className="block text-xs text-muted mb-1.5">Note</label>
            <input
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Optional"
              className="w-full rounded-card border border-paper-line bg-white/70 px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="rounded-card bg-ink text-paper px-5 py-2.5 text-sm font-medium hover:bg-ink-soft transition-colors disabled:opacity-60"
          >
            {saving ? "Saving…" : "Add expense"}
          </button>
          {error && <p className="text-brick text-sm col-span-full">{error}</p>}
        </form>
      )}

      <div className="ledger-card overflow-hidden">
        <div className="flex items-center justify-between px-6 pt-5 pb-3">
          <p className="text-xs uppercase tracking-widest text-muted">{month}</p>
          <p className="text-sm font-mono text-ink">Total: {money(total)}</p>
        </div>
        {loading ? (
          <p className="px-6 pb-5 text-sm text-muted">Loading…</p>
        ) : expenses.length === 0 ? (
          <p className="px-6 pb-5 text-sm text-muted">No expenses logged this month.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-muted border-b border-paper-line">
                <th className="px-6 py-2.5 font-medium">Date</th>
                <th className="px-3 py-2.5 font-medium">Type</th>
                <th className="px-3 py-2.5 font-medium">Note</th>
                <th className="px-3 py-2.5 font-medium text-right">Amount</th>
                {isManager && <th className="px-6 py-2.5 font-medium text-right">—</th>}
              </tr>
            </thead>
            <tbody>
              {expenses.map((e) => (
                <tr key={e.id} className="border-b border-paper-line last:border-0">
                  <td className="px-6 py-3 font-mono">
                    {new Date(e.date).toLocaleDateString(undefined, {
                      day: "2-digit",
                      month: "short",
                    })}
                  </td>
                  <td className="px-3 py-3">
                    <span className="inline-block rounded-full bg-teal/10 text-teal-deep px-2.5 py-0.5 text-xs font-medium">
                      {TYPES.find((t) => t.value === e.type)?.label}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-muted">{e.description || "—"}</td>
                  <td className="px-3 py-3 text-right font-mono">{money(e.amount)}</td>
                  {isManager && (
                    <td className="px-6 py-3 text-right">
                      <button
                        onClick={() => handleDelete(e.id)}
                        className="text-xs text-brick hover:underline"
                      >
                        Delete
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
