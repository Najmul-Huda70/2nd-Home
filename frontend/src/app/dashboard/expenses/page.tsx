"use client";

import { useCallback, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Pencil, Trash2, X } from "lucide-react";
import { api, ApiRequestError } from "@/lib/api";
import { useCurrentUser } from "@/components/CurrentUserContext";
import CycleHeaderMeta from "@/components/CycleHeaderMeta";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
  const queryClient = useQueryClient();

  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Edit mode state
  const [editMode, setEditMode] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, { amount: string; description: string }>>({});
  const [savingEdits, setSavingEdits] = useState(false);
  const [mobileEditing, setMobileEditing] = useState<{
    expense: Expense;
    amount: string;
    description: string;
  } | null>(null);
  const [savingMobileEdit, setSavingMobileEdit] = useState(false);

  const [form, setForm] = useState({
    recordedById: "",
    amount: "",
    date: today(),
    description: "",
  });

  const { data: cycles = [], isFetched: cyclesLoaded } = useQuery({
    queryKey: ["cycles", "all"],
    queryFn: () => api.get<MessCycle[]>("/summary/cycles"),
  });

  const activeCycle = cycles.find((c) => c.status === "OPEN") ?? cycles[0] ?? null;

  const { data: expenses = [], isFetched: expensesLoaded } = useQuery({
    queryKey: ["expenses", activeCycle?.id ?? "current"],
    queryFn: () =>
      api.get<Expense[]>(activeCycle ? `/expenses?cycleId=${activeCycle.id}` : "/expenses"),
    enabled: cyclesLoaded,
  });

  const { data: members = [] } = useQuery({
    queryKey: ["members", "approved"],
    queryFn: () => api.get<Member[]>("/users"),
    enabled: isManager,
  });

  const initialLoaded = cyclesLoaded && (!activeCycle || expensesLoaded);

  const invalidateExpenseQueries = useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["expenses"] }),
      queryClient.invalidateQueries({ queryKey: ["summary"] }),
      queryClient.invalidateQueries({ queryKey: ["cycle-records"] }),
    ]);
  }, [queryClient]);

  const effectiveRecordedById = form.recordedById || user?.id || members[0]?.id || "";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await api.post("/expenses", {
        type: "BAZAAR",
        recordedById: effectiveRecordedById,
        amount: Number(form.amount),
        date: form.date,
        description: form.description,
      });
      setForm((f) => ({ ...f, amount: "", date: today(), description: "" }));
      await invalidateExpenseQueries();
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
        await invalidateExpenseQueries();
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
      await invalidateExpenseQueries();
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
            <CycleHeaderMeta
              cycleNumber={activeCycle.cycleNumber}
              managerName={activeCycle.manager?.name}
              startDate={activeCycle.startDate}
              endDate={activeCycle.endDate}
              isClosed={activeCycle.status === "CLOSED"}
            />
          )}
        </div>
      </header>

      {isManager && isCycleOpen && (
        <form
          onSubmit={handleSubmit}
          className="ledger-card pl-6 sm:pl-8 pr-5 sm:pr-6 py-5 sm:py-6 mb-6 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end print:hidden"
        >
          <div>
            <label className="block text-xs text-muted mb-1.5">Bazaar by</label>
            <Select
              value={effectiveRecordedById}
              onValueChange={(val) => setForm({ ...form, recordedById: val })}
            >
              <SelectTrigger aria-label="Bazaar by" className="w-full h-9.5 text-sm bg-white/70">
                <SelectValue placeholder="Select member" />
              </SelectTrigger>
              <SelectContent>
                {members.map((m) => (
                  <SelectItem key={m.id} value={m.id}>
                    {m.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <label htmlFor="expense-amount" className="block text-xs text-muted mb-1.5">
              Amount (৳)
            </label>
            <input
              id="expense-amount"
              type="number"
              min="1"
              step="0.01"
              required
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
              className="w-full h-9.5 rounded-card border border-paper-line bg-white/70 px-3 text-sm font-mono focus:outline-hidden focus:border-teal"
            />
          </div>
          <div>
            <label className="block text-xs text-muted mb-1.5">Date</label>
            <DatePicker
              value={form.date}
              onChange={(val) => setForm({ ...form, date: val })}
              ariaLabel="Bazaar date"
            />
          </div>
          <div>
            <label htmlFor="expense-note" className="block text-xs text-muted mb-1.5">
              Note
            </label>
            <input
              id="expense-note"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Optional"
              className="w-full h-9.5 rounded-card border border-paper-line bg-white/70 px-3 text-sm focus:outline-hidden focus:border-teal"
            />
          </div>
          <Button type="submit" disabled={saving} className="h-9.5 w-full sm:w-auto">
            {saving ? "Saving…" : "Add bazaar"}
          </Button>
          {error && <p className="text-brick text-sm col-span-full">{error}</p>}
        </form>
      )}

      <div className="ledger-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 pl-6 sm:pl-8 pr-4 sm:pr-6 pt-5 pb-3">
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
                        className="hidden sm:inline-flex"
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
          <p className="pl-6 sm:pl-8 pr-4 sm:pr-6 pb-5 text-sm text-muted">Loading…</p>
        ) : expenses.length === 0 ? (
          <p className="pl-6 sm:pl-8 pr-4 sm:pr-6 pb-5 text-sm text-muted">
            No expenses logged in this cycle.
          </p>
        ) : (
          <>
            {/* Mobile stacked expense cards (tap row in edit mode to open modal) */}
            <div className="sm:hidden divide-y divide-paper-line pl-6 pr-4 pb-2">
              {editMode && (
                <p className="py-2 text-xs text-teal-deep font-medium">
                  Tap any row below to edit or delete.
                </p>
              )}
              {expenses.map((e) => {
                const dateLabel = new Date(e.date).toLocaleDateString();
                const clickable = isManager && isCycleOpen && editMode;

                return (
                  <div
                    key={e.id}
                    role={clickable ? "button" : undefined}
                    tabIndex={clickable ? 0 : undefined}
                    onClick={
                      clickable
                        ? () =>
                            setMobileEditing({
                              expense: e,
                              amount: String(e.amount),
                              description: e.description ?? "",
                            })
                        : undefined
                    }
                    onKeyDown={
                      clickable
                        ? (ev) => {
                            if (ev.key === "Enter" || ev.key === " ") {
                              ev.preventDefault();
                              setMobileEditing({
                                expense: e,
                                amount: String(e.amount),
                                description: e.description ?? "",
                              });
                            }
                          }
                        : undefined
                    }
                    className={`py-3.5 space-y-1 ${
                      clickable
                        ? "cursor-pointer rounded px-2 -mx-2 hover:bg-paper-warm/60 active:bg-paper-warm transition-colors"
                        : ""
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-medium text-ink truncate">
                        {e.recordedBy?.name || "—"}
                      </span>
                      <span className="font-mono text-sm font-semibold text-ink tabular-nums whitespace-nowrap flex items-center gap-1.5">
                        {money(e.amount)}
                        {clickable && <Pencil className="h-3 w-3 text-teal-deep" />}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-xs text-muted">
                      <span className="truncate">{e.description || "—"}</span>
                      <span className="font-mono whitespace-nowrap">{dateLabel}</span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Tablet & Desktop expenses table */}
            <div className="hidden sm:block overflow-x-auto pl-2">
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
                <tbody className="tabular-nums">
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
          </>
        )}
      </div>

      {/* Mobile single-row edit modal */}
      <AlertDialog
        open={Boolean(mobileEditing)}
        onOpenChange={(open) => {
          if (!open) setMobileEditing(null);
        }}
      >
        <AlertDialogContent>
          {mobileEditing && (
            <form
              onSubmit={async (ev) => {
                ev.preventDefault();
                setSavingMobileEdit(true);
                setError(null);
                try {
                  await api.put("/expenses/batch", {
                    updates: [
                      {
                        id: mobileEditing.expense.id,
                        amount: Number(mobileEditing.amount),
                        description: mobileEditing.description.trim(),
                      },
                    ],
                  });
                  await invalidateExpenseQueries();
                  setMobileEditing(null);
                } catch (err) {
                  setError(
                    err instanceof ApiRequestError ? err.message : "Couldn't update expense."
                  );
                } finally {
                  setSavingMobileEdit(false);
                }
              }}
            >
              <AlertDialogHeader>
                <AlertDialogTitle>Edit expense</AlertDialogTitle>
                <AlertDialogDescription>
                  {mobileEditing.expense.recordedBy?.name || "Member"} ·{" "}
                  {new Date(mobileEditing.expense.date).toLocaleDateString()}
                </AlertDialogDescription>
              </AlertDialogHeader>

              <div className="mt-4 space-y-3">
                <div>
                  <label
                    htmlFor="mobile-edit-amount"
                    className="block text-xs uppercase tracking-widest text-muted mb-1.5"
                  >
                    Amount (৳)
                  </label>
                  <input
                    id="mobile-edit-amount"
                    type="number"
                    min="1"
                    step="0.01"
                    required
                    value={mobileEditing.amount}
                    onChange={(ev) =>
                      setMobileEditing((prev) =>
                        prev ? { ...prev, amount: ev.target.value } : prev
                      )
                    }
                    className="w-full h-10 rounded-card border border-paper-line bg-white/70 px-3 text-sm font-mono text-ink focus:border-teal outline-hidden"
                  />
                </div>
                <div>
                  <label
                    htmlFor="mobile-edit-note"
                    className="block text-xs uppercase tracking-widest text-muted mb-1.5"
                  >
                    Note
                  </label>
                  <input
                    id="mobile-edit-note"
                    type="text"
                    value={mobileEditing.description}
                    onChange={(ev) =>
                      setMobileEditing((prev) =>
                        prev ? { ...prev, description: ev.target.value } : prev
                      )
                    }
                    placeholder="Optional"
                    className="w-full h-10 rounded-card border border-paper-line bg-white/70 px-3 text-sm text-ink focus:border-teal outline-hidden"
                  />
                </div>
              </div>

              <AlertDialogFooter className="mt-5 flex-row justify-between sm:justify-between">
                <Button
                  type="button"
                  variant="outline"
                  disabled={savingMobileEdit}
                  className="text-brick border-brick/40 hover:bg-brick-soft/30"
                  onClick={async () => {
                    const targetId = mobileEditing.expense.id;
                    setSavingMobileEdit(true);
                    try {
                      await handleDelete(targetId);
                      setMobileEditing(null);
                    } finally {
                      setSavingMobileEdit(false);
                    }
                  }}
                >
                  Delete
                </Button>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={savingMobileEdit}
                    onClick={() => setMobileEditing(null)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={savingMobileEdit}>
                    {savingMobileEdit ? "Saving…" : "Save"}
                  </Button>
                </div>
              </AlertDialogFooter>
            </form>
          )}
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
