"use client";

import { useEffect, useState } from "react";
import { api, ApiRequestError } from "@/lib/api";
import { useCurrentUser } from "@/components/CurrentUserContext";
import CycleSelect from "@/components/CycleSelect";
import type { Meal, Member, MessCycle } from "@/lib/types";

function today() {
  return new Date().toISOString().slice(0, 10);
}

export default function MealsPage() {
  const { user } = useCurrentUser();
  const isManager = user?.role === "MANAGER";

  const [cycles, setCycles] = useState<MessCycle[]>([]);
  const [cycleId, setCycleId] = useState("");
  const [meals, setMeals] = useState<Meal[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    userId: "",
    date: today(),
    breakfast: "1",
    lunch: "1",
    dinner: "1",
  });

  function loadMeals(targetCycleId = cycleId) {
    setLoading(true);
    const base = isManager ? "/meals/all" : "/meals";
    const path = targetCycleId ? `${base}?cycleId=${targetCycleId}` : base;
    api
      .get<Meal[]>(path)
      .then(setMeals)
      .catch(() => setError("Couldn't load meals."))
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
    loadMeals(cycleId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cycleId, user]);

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
      if (isManager) {
        await api.post("/meals", {
          userId: form.userId,
          date: form.date,
          breakfast: Number(form.breakfast),
          lunch: Number(form.lunch),
          dinner: Number(form.dinner),
        });
      } else {
        await api.post("/meals/self", {
          date: form.date,
          breakfast: Number(form.breakfast),
          lunch: Number(form.lunch),
          dinner: Number(form.dinner),
        });
      }
      loadMeals();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Couldn't save the entry.");
    } finally {
      setSaving(false);
    }
  }

  const selectedCycle = cycles.find((c) => c.id === cycleId);
  const isCycleOpen = selectedCycle?.status !== "CLOSED";

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4 mb-8">
        <div>
          <p className="text-xs uppercase tracking-widest text-muted mb-1">Meals</p>
          <h1 className="font-display text-3xl text-ink">Meal ledger</h1>
        </div>
        <CycleSelect cycles={cycles} value={cycleId} onChange={setCycleId} />
      </div>

      {user && isCycleOpen && (
        <form
          onSubmit={handleSubmit}
          className="ledger-card p-6 mb-6 grid grid-cols-2 sm:grid-cols-6 gap-3 items-end"
        >
          {isManager ? (
            <div className="col-span-2 sm:col-span-2">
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
          ) : (
            <div className="col-span-2 sm:col-span-2 flex items-center">
              <p className="text-xs text-muted">
                Toggle your own meals for <strong>today or upcoming days</strong>.
              </p>
            </div>
          )}
          <div>
            <label className="block text-xs text-muted mb-1.5">Date</label>
            <input
              type="date"
              min={isManager ? undefined : today()}
              value={form.date}
              onChange={(e) => setForm({ ...form, date: e.target.value })}
              className="w-full rounded-card border border-paper-line bg-white/70 px-3 py-2 text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs text-muted mb-1.5">Breakfast</label>
            <input
              type="number"
              step="0.5"
              min="0"
              value={form.breakfast}
              onChange={(e) => setForm({ ...form, breakfast: e.target.value })}
              className="w-full rounded-card border border-paper-line bg-white/70 px-3 py-2 text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs text-muted mb-1.5">Lunch</label>
            <input
              type="number"
              step="0.5"
              min="0"
              value={form.lunch}
              onChange={(e) => setForm({ ...form, lunch: e.target.value })}
              className="w-full rounded-card border border-paper-line bg-white/70 px-3 py-2 text-sm font-mono"
            />
          </div>
          <div className="flex gap-2">
            <div className="flex-1">
              <label className="block text-xs text-muted mb-1.5">Dinner</label>
              <input
                type="number"
                step="0.5"
                min="0"
                value={form.dinner}
                onChange={(e) => setForm({ ...form, dinner: e.target.value })}
                className="w-full rounded-card border border-paper-line bg-white/70 px-3 py-2 text-sm font-mono"
              />
            </div>
          </div>
          <div className="col-span-2 sm:col-span-6 flex items-center justify-between">
            {error && <p className="text-brick text-sm">{error}</p>}
            <button
              type="submit"
              disabled={saving || !form.userId}
              className="ml-auto rounded-card bg-ink text-paper px-5 py-2.5 text-sm font-medium hover:bg-ink-soft transition-colors disabled:opacity-60"
            >
              {saving ? "Saving…" : "Save entry"}
            </button>
          </div>
        </form>
      )}

      <div className="ledger-card overflow-hidden">
        <p className="text-xs uppercase tracking-widest text-muted px-6 pt-5 pb-3">
          {isManager ? "All members" : "Your meals"} —{" "}
          {selectedCycle ? `Cycle #${selectedCycle.cycleNumber}` : "Current cycle"}
        </p>
        {loading ? (
          <p className="px-6 pb-5 text-sm text-muted">Loading…</p>
        ) : meals.length === 0 ? (
          <p className="px-6 pb-5 text-sm text-muted">No meals recorded yet this month.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-muted border-b border-paper-line">
                <th className="px-6 py-2.5 font-medium">Date</th>
                {isManager && <th className="px-3 py-2.5 font-medium">Member</th>}
                <th className="px-3 py-2.5 font-medium text-right">Breakfast</th>
                <th className="px-3 py-2.5 font-medium text-right">Lunch</th>
                <th className="px-3 py-2.5 font-medium text-right">Dinner</th>
                <th className="px-6 py-2.5 font-medium text-right">Total</th>
              </tr>
            </thead>
            <tbody className="font-mono">
              {meals.map((m) => (
                <tr key={m.id} className="border-b border-paper-line last:border-0">
                  <td className="px-6 py-3 font-body">
                    {new Date(m.date).toLocaleDateString(undefined, {
                      day: "2-digit",
                      month: "short",
                    })}
                  </td>
                  {isManager && <td className="px-3 py-3 font-body">{m.user?.name}</td>}
                  <td className="px-3 py-3 text-right">{m.breakfast}</td>
                  <td className="px-3 py-3 text-right">{m.lunch}</td>
                  <td className="px-3 py-3 text-right">{m.dinner}</td>
                  <td className="px-6 py-3 text-right font-medium">
                    {m.breakfast + m.lunch + m.dinner}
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
