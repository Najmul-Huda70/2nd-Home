"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { api, ApiRequestError } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { OPENING_COL_KEY, type DepositCellData, type MemberDepositRow } from "@/components/DepositMatrixTable";
import type { MemberPointRow } from "@/components/MealMatrixTable";
import type { DepositMatrixResponse, Expense, MealMatrixResponse } from "@/lib/types";

const MealMatrixTable = dynamic(() => import("@/components/MealMatrixTable"));
const DepositMatrixTable = dynamic(() => import("@/components/DepositMatrixTable"));

type TabKey = "meals" | "expenses" | "deposits";

function money(n: number) {
  return `৳${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

interface CycleRecordsTabsProps {
  cycleId: string;
  cycleNumber: number;
  currentUserId: string;
}

export default function CycleRecordsTabs({
  cycleId,
  cycleNumber,
  currentUserId,
}: CycleRecordsTabsProps) {
  const [tab, setTab] = useState<TabKey>("meals");
  const [mealMatrix, setMealMatrix] = useState<MealMatrixResponse | null>(null);
  const [expenses, setExpenses] = useState<Expense[] | null>(null);
  const [depositMatrix, setDepositMatrix] = useState<DepositMatrixResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loading =
    !error &&
    ((tab === "meals" && !mealMatrix) ||
      (tab === "expenses" && !expenses) ||
      (tab === "deposits" && !depositMatrix));

  useEffect(() => {
    if (!cycleId) return;
    let cancelled = false;

    const needsFetch =
      (tab === "meals" && !mealMatrix) ||
      (tab === "expenses" && !expenses) ||
      (tab === "deposits" && !depositMatrix);

    if (!needsFetch) return;

    const req =
      tab === "meals"
        ? api.get<MealMatrixResponse>(`/meals/matrix?cycleId=${cycleId}`).then((data) => {
            if (!cancelled) setMealMatrix(data);
          })
        : tab === "expenses"
          ? api.get<Expense[]>(`/expenses?cycleId=${cycleId}`).then((data) => {
              if (!cancelled) setExpenses(data);
            })
          : api
              .get<DepositMatrixResponse>(`/deposits/matrix?cycleId=${cycleId}`)
              .then((data) => {
                if (!cancelled) setDepositMatrix(data);
              });

    req.catch((err) => {
      if (!cancelled) {
        setError(err instanceof ApiRequestError ? err.message : "Could not load cycle records.");
      }
    });

    return () => {
      cancelled = true;
    };
  }, [cycleId, tab, mealMatrix, expenses, depositMatrix]);

  const mealData = useMemo(() => {
    if (!mealMatrix) {
      return {
        dates: [] as string[],
        rows: [] as MemberPointRow[],
        dailyTotals: {} as Record<string, number>,
        grandTotal: 0,
      };
    }

    const dateSet = new Set<string>();
    const pointsLookup = new Map<string, Record<string, number>>();

    for (const m of mealMatrix.meals) {
      const d = m.date.slice(0, 10);
      dateSet.add(d);
      const userMap = pointsLookup.get(m.userId) ?? {};
      const pts = Number(m.breakfast) + Number(m.lunch) + Number(m.dinner);
      userMap[d] = Math.round(((userMap[d] ?? 0) + pts) * 100) / 100;
      pointsLookup.set(m.userId, userMap);
    }

    const sortedDates = Array.from(dateSet).sort((a, b) => b.localeCompare(a));
    const totalsByDate: Record<string, number> = {};
    for (const d of sortedDates) totalsByDate[d] = 0;

    let totalAll = 0;
    const memberRows: MemberPointRow[] = mealMatrix.members.map((member) => {
      const pointsByDate = pointsLookup.get(member.id) ?? {};
      let memberTotal = 0;
      for (const d of sortedDates) {
        const val = pointsByDate[d] ?? 0;
        memberTotal += val;
        totalsByDate[d] = (totalsByDate[d] ?? 0) + val;
      }
      totalAll += memberTotal;
      return {
        userId: member.id,
        name: member.name,
        role: member.role,
        pointsByDate,
        total: memberTotal,
      };
    });

    return {
      dates: sortedDates,
      rows: memberRows,
      dailyTotals: totalsByDate,
      grandTotal: totalAll,
    };
  }, [mealMatrix]);

  const depositData = useMemo(() => {
    if (!depositMatrix) {
      return {
        columnsList: [] as string[],
        rows: [] as MemberDepositRow[],
        columnTotals: {} as Record<string, number>,
        openingTotal: 0,
        grandTotal: 0,
      };
    }

    const colOrder: string[] = [];
    const colSet = new Set<string>();
    const cellLookup = new Map<string, Record<string, DepositCellData>>();

    for (const d of depositMatrix.deposits) {
      const col = d.columnName || "Cash 1";
      if (!colSet.has(col)) {
        colSet.add(col);
        colOrder.push(col);
      }
      const map = cellLookup.get(d.userId) ?? {};
      const existing = map[col];
      map[col] = {
        amount: (existing?.amount ?? 0) + d.amount,
        date: d.date,
      };
      cellLookup.set(d.userId, map);
    }

    colOrder.reverse();

    const totalsByCol: Record<string, number> = {};
    for (const col of colOrder) totalsByCol[col] = 0;

    const openingMap = depositMatrix.openingBalances ?? {};
    const showOpening =
      depositMatrix.cycle.cycleNumber > 1 && Object.keys(openingMap).length > 0;
    const allColumns = showOpening ? [...colOrder, OPENING_COL_KEY] : colOrder;

    let totalOpening = 0;
    let totalAll = 0;

    const memberRows: MemberDepositRow[] = depositMatrix.members.map((member) => {
      const cellsByColumn = cellLookup.get(member.id) ?? {};
      const openingBalance = Math.round((openingMap[member.id] ?? 0) * 100) / 100;
      totalOpening += openingBalance;

      let memberCash = 0;
      for (const col of colOrder) {
        const amt = cellsByColumn[col]?.amount ?? 0;
        memberCash += amt;
        totalsByCol[col] = (totalsByCol[col] ?? 0) + amt;
      }
      const memberTotal = Math.round((openingBalance + memberCash) * 100) / 100;
      totalAll += memberTotal;
      return {
        userId: member.id,
        name: member.name,
        role: member.role,
        openingBalance,
        cellsByColumn,
        total: memberTotal,
      };
    });

    return {
      columnsList: allColumns,
      rows: memberRows,
      columnTotals: totalsByCol,
      openingTotal: Math.round(totalOpening * 100) / 100,
      grandTotal: Math.round(totalAll * 100) / 100,
    };
  }, [depositMatrix]);

  const expenseTotal = useMemo(
    () => (expenses ?? []).reduce((sum, e) => sum + e.amount, 0),
    [expenses]
  );

  const noop = async () => {};

  return (
    <section aria-labelledby="cycle-records-heading" className="mt-6">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h2 id="cycle-records-heading" className="text-xs uppercase tracking-widest text-muted">
          Cycle #{cycleNumber} records
        </h2>

        <div
          role="tablist"
          aria-label="Cycle ledger records"
          className="inline-flex rounded-card border border-paper-line bg-white/70 p-1 gap-1"
        >
          {(
            [
              { key: "meals", label: "Meals" },
              { key: "expenses", label: "Expenses" },
              { key: "deposits", label: "Deposits" },
            ] as const
          ).map((item) => {
            const active = tab === item.key;
            return (
              <button
                key={item.key}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => {
                  setError(null);
                  setTab(item.key);
                }}
                className={`px-3.5 py-1.5 rounded text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? "bg-teal-deep text-paper shadow-sm"
                    : "text-muted hover:text-ink hover:bg-paper-warm/50"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-4 rounded-card bg-brick-soft/40 border border-brick/30 text-ink text-sm px-4 py-3"
        >
          {error}
        </div>
      )}

      {loading && (
        <Card className="pl-8 pr-6 py-6">
          <p className="text-sm text-muted">Loading {tab}…</p>
        </Card>
      )}

      {!loading && tab === "meals" && mealMatrix && (
        <MealMatrixTable
          key={`overview-meals-${cycleId}`}
          cycleNumber={mealMatrix.cycle.cycleNumber}
          isCycleOpen={false}
          isManager={false}
          currentUserId={currentUserId}
          dates={mealData.dates}
          rows={mealData.rows}
          dailyTotals={mealData.dailyTotals}
          grandTotal={mealData.grandTotal}
          onSaveEdits={noop}
          onAddDate={noop}
          onDeleteDate={noop}
        />
      )}

      {!loading && tab === "expenses" && expenses && (
        <Card className="overflow-hidden">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Bazaar &amp; bills</CardTitle>
            <span className="font-mono text-sm font-semibold text-ink">
              Total {money(expenseTotal)}
            </span>
          </CardHeader>
          <CardContent className="p-0">
            {expenses.length === 0 ? (
              <p className="px-6 pb-6 text-sm text-muted">No expenses logged in this cycle.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-y border-paper-line text-left text-xs uppercase tracking-wider text-muted bg-paper-warm/40">
                      <th className="pl-8 pr-4 py-2.5 font-medium">Date</th>
                      <th className="px-4 py-2.5 font-medium">Member</th>
                      <th className="px-4 py-2.5 font-medium">Note</th>
                      <th className="pl-4 pr-6 py-2.5 font-medium text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {expenses.map((e) => (
                      <tr key={e.id} className="border-b border-paper-line/60 last:border-b-0">
                        <td className="pl-8 pr-4 py-3 font-mono text-xs text-muted whitespace-nowrap">
                          {new Date(e.date).toLocaleDateString()}
                        </td>
                        <td className="px-4 py-3 text-ink whitespace-nowrap">
                          {e.recordedBy?.name || "—"}
                        </td>
                        <td className="px-4 py-3 text-muted">{e.description || "—"}</td>
                        <td className="pl-4 pr-6 py-3 font-mono text-right font-medium text-ink whitespace-nowrap">
                          {money(e.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {!loading && tab === "deposits" && depositMatrix && (
        <DepositMatrixTable
          key={`overview-deposits-${cycleId}`}
          cycleNumber={depositMatrix.cycle.cycleNumber}
          isCycleOpen={false}
          isManager={false}
          currentUserId={currentUserId}
          openingTotal={depositData.openingTotal}
          columnsList={depositData.columnsList}
          rows={depositData.rows}
          columnTotals={depositData.columnTotals}
          grandTotal={depositData.grandTotal}
          onAddColumn={noop}
          onSaveEdits={noop}
          onDeleteColumn={noop}
        />
      )}
    </section>
  );
}
