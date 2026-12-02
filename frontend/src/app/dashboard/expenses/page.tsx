"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Pencil, Trash2, X } from "lucide-react";
import { api, ApiRequestError } from "@/lib/api";
import { useCurrentUser } from "@/components/CurrentUserContext";
import { Button } from "@/components/ui/button";
import { ActionTooltip } from "@/components/ui/tooltip";
import type { Expense, Member, MessCycle } from "@/lib/types";

function today() {
  return new Date().toISOString().slice(0, 10);
}
function money(n: number) {
  return `৳${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default function ExpensesPage() {
  const { user } = useCurrentUser();
  const isManager = user?.role === "MANAGER";

  const [activeCycle, setActiveCycle] = useState<MessCycle | null>(null);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [initialLoaded, setInitialLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Edit mode state
  const [editMode, setEditMode] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, { amount: string; description: string }>>({});
  const [savingEdits, setSavingEdits] = useState(false);

  const [form, setForm] = useState({
    recordedById: "",
    amount: "",
    date: today(),
    description: "",
  });

  const load = useCallback((targetCycleId?: string) => {
    api
      .get<Expense[]>(targetCycleId ? `/expenses?cycleId=${targetCycleId}` : "/expenses")
      .then(setExpenses)
      .finally(() => setInitialLoaded(true));
  }, []);

  const loadActiveCycle = useCallback(() => {
    api.get<MessCycle[]>("/summary/cycles").then((list) => {
      const current = list.find((c) => c.status === "OPEN") ?? list[0] ?? null;
      setActiveCycle(current);
      if (current) {
        load(current.id);
      } else {
        setInitialLoaded(true);
      }
    });
  }, [load]);

  useEffect(() => {
    loadActiveCycle();
  }, [loadActiveCycle]);

  useEffect(() => {
    if (isManager) {
      api.get<Member[]>("/users").then((data) => {
        setMembers(data);
        setForm((f) => ({
          ...f,
          recordedById: f.recordedById || user?.id || data[0]?.id || "",
        }));
      });
    }
  }, [isManager, user?.id]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await api.post("/expenses", {
        type: "BAZAAR",
        recordedById: form.recordedById,
        amount: Number(form.amount),
        date: form.date,
        description: form.description,
      });
      setForm((f) => ({ ...f, amount: "", date: today(), description: "" }));
      load(activeCycle?.id);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Couldn't save the expense.");
    } finally {
      setSaving(false);
    }
  }

  function enterEditMode() {
    const initial: Record<string, { amount: string; description: string }> = {};
    for (const e of expenses) {
      initial[e.id] = {
        amount: String(e.amount),
        description: e.description ?? "",
      };
    }
    setDrafts(initial);
    setEditMode(true);
  }

  function cancelEditMode() {
    setEditMode(false);
    setDrafts({});
  }

  async function saveAllEdits() {
    setSavingEdits(true);
    setError(null);
    try {
      const updates: Array<{ id: string; amount: number; description?: string }> = [];
      for (const e of expenses) {
        const d = drafts[e.id];
        if (!d) continue;
        const nextAmount = Number(d.amount);
        const nextDesc = d.description.trim();
        const prevDesc = (e.description ?? "").trim();
        if (nextAmount !== e.amount || nextDesc !== prevDesc) {
          updates.push({ id: e.id, amount: nextAmount, description: nextDesc });
        }
      }

      if (updates.length > 0) {
        await api.put("/expenses/batch", { updates });
        load(activeCycle?.id);
      }
      setEditMode(false);
      setDrafts({});
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Couldn't update expenses.");
    } finally {
      setSavingEdits(false);
    }
  }

  async function handleDelete(id: string) {
    setError(null);
    try {
      await api.delete(`/expenses/${id}`);
      load(activeCycle?.id);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Couldn't delete expense.");
    }
  }

  const isCycleOpen = activeCycle?.status !== "CLOSED";
  const total = expenses.reduce((sum, e) => sum + e.amount, 0);

  return (
    <div>
      <header className="mb-6">
        <div>
          <p className="text-xs uppercase tracking-widest text-muted mb-1">Expenses</p>
          <h1 className="font-display text-3xl text-ink">Bazaar &amp; bills</h1>
          {activeCycle && (
            <p className="text-xs font-mono text-muted mt-1.5">
              Cycle #{activeCycle.cycleNumber}
              {activeCycle.label ? ` — ${activeCycle.label}` : ""} ·{" "}
              {new Date(activeCycle.startDate).toLocaleDateString()} –{" "}
              {activeCycle.endDate
                ? new Date(activeCycle.endDate).toLocaleDateString()
                : "Present"}
            </p>
          )}
        </div>
      </header>

      {isManager && isCycleOpen && (
        <form
          onSubmit={handleSubmit}
          className="ledger-card pl-8 pr-6 py-6 mb-6 grid grid-cols-2 sm:grid-cols-5 gap-3 items-end print:hidden"
        >
          <div>
            <label className="block text-xs text-muted mb-1.5">Bazaar by</label>
            <select
              value={form.recordedById}
              onChange={(e) => setForm({ ...form, recordedById: e.target.value })}
              className="w-full rounded-card border border-paper-line bg-white/70 px-3 py-2 text-sm"
            >
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-muted mb-1.5">Amount (৳)</label>
            <input
              type="number"
              min="1"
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
          <Button type="submit" disabled={saving} className="h-9.5">
            {saving ? "Saving…" : "Add bazaar"}
          </Button>
          {error && <p className="text-brick text-sm col-span-full">{error}</p>}
        </form>
      )}

      <div className="ledger-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 pl-8 pr-6 pt-5 pb-3">
          <p className="text-xs uppercase tracking-widest text-muted">
            {activeCycle ? `Cycle #${activeCycle.cycleNumber}` : "Current cycle"}
          </p>
          <div className="flex items-center gap-3">
            <p className="text-sm font-mono text-ink">Total: {money(total)}</p>
            {isManager && isCycleOpen && expenses.length > 0 && (
              <div className="flex items-center gap-1.5 print:hidden">
                {editMode ? (
                  <>
                    <ActionTooltip label="Save changes">
                      <Button
                        type="button"
                        variant="secondary"
                        size="icon"
                        disabled={savingEdits}
                        aria-label="Save expense changes"
                        onClick={saveAllEdits}
                      >
                        <Check className="h-4 w-4" />
                      </Button>
                    </ActionTooltip>
                    <ActionTooltip label="Cancel edit mode">
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        disabled={savingEdits}
                        aria-label="Cancel edit mode"
                        onClick={cancelEditMode}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </ActionTooltip>
                  </>
                ) : (
                  <ActionTooltip label="Edit expenses">
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      aria-label="Enter edit mode"
                      onClick={enterEditMode}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                  </ActionTooltip>
                )}
              </div>
            )}
          </div>
        </div>
        {!initialLoaded ? (
          <p className="pl-8 pr-6 pb-5 text-sm text-muted">Loading…</p>
        ) : expenses.length === 0 ? (
          <p className="pl-8 pr-6 pb-5 text-sm text-muted">No expenses logged in this cycle.</p>
        ) : (
          <div className="overflow-x-auto pl-2">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-muted border-b border-paper-line">
                  <th className="pl-6 pr-3 py-2.5 font-medium">Date</th>
                  <th className="px-3 py-2.5 font-medium">Member</th>
                  <th className="px-3 py-2.5 font-medium">Note</th>
                  <th className="px-3 py-2.5 font-medium text-right">Amount</th>
                  {isManager && isCycleOpen && editMode && (
                    <th className="pl-3 pr-6 py-2.5 font-medium text-right print:hidden">—</th>
                  )}
                </tr>
              </thead>
              <tbody>
                {expenses.map((e) => {
                  const d = drafts[e.id];
                  return (
                    <tr key={e.id} className="border-b border-paper-line last:border-0">
                      <td className="pl-6 pr-3 py-3 font-mono whitespace-nowrap">
                        {new Date(e.date).toLocaleDateString(undefined, {
                          day: "2-digit",
                          month: "short",
                        })}
                      </td>
                      <td className="px-3 py-3 font-medium text-ink whitespace-nowrap">
                        {e.recordedBy?.name || "—"}
                      </td>
                      <td className="px-3 py-3 text-muted">
                        {editMode ? (
                          <input
                            type="text"
                            aria-label="Edit note"
                            value={d?.description ?? ""}
                            onChange={(ev) =>
                              setDrafts((prev) => ({
                                ...prev,
                                [e.id]: {
                                  amount: prev[e.id]?.amount ?? String(e.amount),
                                  description: ev.target.value,
                                },
                              }))
                            }
                            placeholder="Note"
                            className="w-full min-w-[140px] rounded border border-teal bg-white px-2 py-1 text-xs text-ink focus:outline-hidden"
                          />
                        ) : (
                          e.description || "—"
                        )}
                      </td>
                      <td className="px-3 py-3 text-right font-mono">
                        {editMode ? (
                          <input
                            type="number"
                            min="1"
                            step="0.01"
                            aria-label="Edit amount"
                            value={d?.amount ?? String(e.amount)}
                            onChange={(ev) =>
                              setDrafts((prev) => ({
                                ...prev,
                                [e.id]: {
                                  amount: ev.target.value,
                                  description: prev[e.id]?.description ?? e.description ?? "",
                                },
                              }))
                            }
                            className="w-24 rounded border border-teal bg-white px-2 py-1 text-right font-mono text-xs text-ink focus:outline-hidden"
                          />
                        ) : (
                          money(e.amount)
                        )}
                      </td>
                      {isManager && isCycleOpen && editMode && (
                        <td className="pl-3 pr-6 py-3 text-right print:hidden">
                          <ActionTooltip label="Delete expense">
                            <button
                              type="button"
                              aria-label="Delete expense"
                              onClick={() => handleDelete(e.id)}
                              className="rounded p-1 text-brick hover:bg-brick-soft/40 transition-colors cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </ActionTooltip>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
