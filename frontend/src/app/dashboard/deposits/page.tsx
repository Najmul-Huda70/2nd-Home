"use client";

import { useEffect, useState } from "react";
import { api, ApiRequestError } from "@/lib/api";
import { useCurrentUser } from "@/components/CurrentUserContext";
import CycleSelect from "@/components/CycleSelect";
import type { Deposit, Member, MessCycle } from "@/lib/types";

function today() {
  return new Date().toISOString().slice(0, 10);
}
function money(n: number) {
  return `৳${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default function DepositsPage() {
  const { user } = useCurrentUser();
  const isManager = user?.role === "MANAGER";

  const [cycles, setCycles] = useState<MessCycle[]>([]);
  const [cycleId, setCycleId] = useState("");
  const [deposits, setDeposits] = useState<Deposit[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({ userId: "", amount: "", date: today(), note: "" });

  function load(targetCycleId = cycleId) {
    setLoading(true);
    const base = isManager ? "/deposits/all" : "/deposits";
    const path = targetCycleId ? `${base}?cycleId=${targetCycleId}` : base;
    api
      .get<Deposit[]>(path)
      .then(setDeposits)
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    api.get<MessCycle[]>("/summary/cycles").then((list) => {
      setCycles(list);
      const activeId = list.find((c) => c.status === "OPEN")?.id ?? list[0]?.id ?? "";
      setCycleId(activeId);
    });
  }, []);

  useEffect(() => {
    if (!user || !cycleId) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load(cycleId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, cycleId]);

  useEffect(() => {
    if (isManager) {
      api.get<Member[]>("/users").then((data) => {
        setMembers(data);
        setForm((f) => ({ ...f, userId: f.userId || data[0]?.id || "" }));
      });
    }
  }, [isManager]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await api.post("/deposits", { ...form, amount: Number(form.amount) });
      setForm({ ...form, amount: "", note: "" });
      load();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Couldn't save the deposit.");
    } finally {
      setSaving(false);
    }
  }

  const total = deposits.reduce((sum, d) => sum + d.amount, 0);

  const selectedCycle = cycles.find((c) => c.id === cycleId);
  const isCycleOpen = selectedCycle?.status !== "CLOSED";

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4 mb-8">
        <div>
          <p className="text-xs uppercase tracking-widest text-muted mb-1">Deposits</p>
          <h1 className="font-display text-3xl text-ink">Deposit history</h1>
        </div>
        <CycleSelect cycles={cycles} value={cycleId} onChange={setCycleId} />
      </div>

      {isManager && isCycleOpen && (
        <form
          onSubmit={handleSubmit}
          className="ledger-card p-6 mb-6 grid grid-cols-2 sm:grid-cols-5 gap-3 items-end"
        >
          <div>
            <label className="block text-xs text-muted mb-1.5">Member</label>
            <select
              value={form.userId}
              onChange={(e) => setForm({ ...form, userId: e.target.value })}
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
              value={form.note}
              onChange={(e) => setForm({ ...form, note: e.target.value })}
              placeholder="Optional"
              className="w-full rounded-card border border-paper-line bg-white/70 px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={saving || !form.userId}
            className="rounded-card bg-ink text-paper px-5 py-2.5 text-sm font-medium hover:bg-ink-soft transition-colors disabled:opacity-60"
          >
            {saving ? "Saving…" : "Log deposit"}
          </button>
          {error && <p className="text-brick text-sm col-span-full">{error}</p>}
        </form>
      )}

      <div className="ledger-card overflow-hidden">
        <div className="flex items-center justify-between px-6 pt-5 pb-3">
          <p className="text-xs uppercase tracking-widest text-muted">
            {isManager ? "All members" : "Your deposits"}
          </p>
          <p className="text-sm font-mono text-ink">Total: {money(total)}</p>
        </div>
        {loading ? (
          <p className="px-6 pb-5 text-sm text-muted">Loading…</p>
        ) : deposits.length === 0 ? (
          <p className="px-6 pb-5 text-sm text-muted">No deposits recorded yet.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-muted border-b border-paper-line">
                <th className="px-6 py-2.5 font-medium">Date</th>
                {isManager && <th className="px-3 py-2.5 font-medium">Member</th>}
                <th className="px-3 py-2.5 font-medium">Note</th>
                <th className="px-6 py-2.5 font-medium text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              {deposits.map((d) => (
                <tr key={d.id} className="border-b border-paper-line last:border-0">
                  <td className="px-6 py-3 font-mono">
                    {new Date(d.date).toLocaleDateString(undefined, {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    })}
                  </td>
                  {isManager && <td className="px-3 py-3">{d.user?.name}</td>}
                  <td className="px-3 py-3 text-muted">{d.note || "—"}</td>
                  <td className="px-6 py-3 text-right font-mono text-teal-deep font-medium">
                    {money(d.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
