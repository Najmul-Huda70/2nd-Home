"use client";

import dynamic from "next/dynamic";
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { buildDepositData, buildMealData } from "@/lib/cycleRecords";
import { OPENING_COL_KEY } from "@/components/DepositMatrixTable";
import StatCard from "@/components/StatCard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type {
  DepositMatrixResponse,
  Expense,
  MealMatrixResponse,
  MessSummary,
} from "@/lib/types";

function money(n: number) {
  return `৳${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function TableSkeleton() {
  return (
    <Card className="pl-8 pr-6 py-6 space-y-3" aria-hidden="true">
      <div className="h-3 w-40 rounded bg-paper-line/70 animate-pulse" />
      <div className="h-8 w-full rounded bg-paper-line/40 animate-pulse" />
      <div className="h-8 w-full rounded bg-paper-line/40 animate-pulse" />
      <div className="h-8 w-full rounded bg-paper-line/40 animate-pulse" />
    </Card>
  );
}

const MemberBalanceTable = dynamic(() => import("@/components/MemberBalanceTable"), {
  loading: () => <TableSkeleton />,
});
const CycleRecordsTabs = dynamic(() => import("@/components/CycleRecordsTabs"), {
  loading: () => <TableSkeleton />,
});

interface CycleStatementViewProps {
  summary: MessSummary;
  messName?: string;
  currentUserId?: string;
  loading?: boolean;
  showRecords?: boolean;
}

export default function CycleStatementView({
  summary,
  messName,
  currentUserId,
  loading = false,
  showRecords = false,
}: CycleStatementViewProps) {
  const myRow = useMemo(
    () => (currentUserId ? summary.perMember.find((m) => m.userId === currentUserId) : undefined),
    [summary, currentUserId]
  );

  const mealsQuery = useQuery({
    queryKey: ["cycle-records", "meals", summary.cycleId],
    queryFn: () => api.get<MealMatrixResponse>(`/meals/matrix?cycleId=${summary.cycleId}`),
    enabled: Boolean(summary.cycleId),
  });

  const expensesQuery = useQuery({
    queryKey: ["cycle-records", "expenses", summary.cycleId],
    queryFn: () => api.get<Expense[]>(`/expenses?cycleId=${summary.cycleId}`),
    enabled: Boolean(summary.cycleId),
  });

  const depositsQuery = useQuery({
    queryKey: ["cycle-records", "deposits", summary.cycleId],
    queryFn: () => api.get<DepositMatrixResponse>(`/deposits/matrix?cycleId=${summary.cycleId}`),
    enabled: Boolean(summary.cycleId),
  });

  const mealData = useMemo(() => buildMealData(mealsQuery.data), [mealsQuery.data]);
  const depositData = useMemo(() => buildDepositData(depositsQuery.data), [depositsQuery.data]);
  const expenses = expensesQuery.data ?? [];
  const expenseTotal = useMemo(
    () => expenses.reduce((sum, e) => sum + e.amount, 0),
    [expenses]
  );

  const balanceTotals = useMemo(() => {
    return summary.perMember.reduce(
      (acc, m) => ({
        opening: acc.opening + m.openingBalance,
        meals: acc.meals + m.meals,
        totalCost: acc.totalCost + m.totalCost,
        deposit: acc.deposit + m.openingBalance + m.deposit,
        balance: acc.balance + m.balance,
      }),
      { opening: 0, meals: 0, totalCost: 0, deposit: 0, balance: 0 }
    );
  }, [summary.perMember]);

  const chronologicalDates = useMemo(
    () => [...mealData.dates].sort((a, b) => a.localeCompare(b)),
    [mealData.dates]
  );

  return (
    <>
      <div className={`print:hidden ${loading ? "opacity-80 transition-opacity" : ""}`}>
        <section aria-labelledby="cycle-glance-heading" className="mb-6">
          <Card>
            <CardHeader className="px-5 sm:px-6">
              <CardTitle id="cycle-glance-heading">
                Cycle #{summary.cycleNumber}, at a glance
              </CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-4 px-4 sm:px-6">
              <StatCard label="Meal Rate" value={money(summary.mealRate)} hint="per meal" />
              <StatCard label="Total Meals" value={summary.totalMeals.toString()} hint="cycle-wide" />
              <StatCard label="Total Expense" value={money(summary.totalExpense)} hint="this cycle" />
              <StatCard
                label="Cash in Hand"
                value={money(summary.cashInHand)}
                tone={summary.cashInHand >= 0 ? "positive" : "negative"}
                hint="available for bazaar"
              />
            </CardContent>
          </Card>
        </section>

        {myRow && (
          <section aria-labelledby="your-ledger-heading" className="mb-6">
            <Card>
              <CardHeader className="px-5 sm:px-6">
                <CardTitle id="your-ledger-heading">Your ledger</CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-4 px-4 sm:px-6">
                <StatCard label="Your Meals" value={myRow.meals.toString()} />
                <StatCard label="Your Cost" value={money(myRow.totalCost)} />
                <StatCard
                  label="Your Deposit"
                  value={money(myRow.openingBalance + myRow.deposit)}
                />
                <StatCard
                  label="Balance"
                  value={money(myRow.balance)}
                  tone={myRow.balance >= 0 ? "positive" : "negative"}
                  hint={myRow.balance >= 0 ? "in credit" : "due to mess"}
                />
              </CardContent>
            </Card>
          </section>
        )}

        {showRecords && currentUserId ? (
          <CycleRecordsTabs
            key={`records-${summary.cycleId}`}
            cycleId={summary.cycleId}
            cycleNumber={summary.cycleNumber}
            currentUserId={currentUserId}
            members={summary.perMember}
          />
        ) : (
          <MemberBalanceTable
            key={`balances-${summary.cycleId}`}
            cycleNumber={summary.cycleNumber}
            members={summary.perMember}
          />
        )}
      </div>

      {/* Dedicated structured Print / PDF Statement (Black & White) */}
      <div className="print-only-statement bg-white text-black">
        <div className="border-b-2 border-black pb-4 mb-5 flex items-end justify-between">
          <div>
            <p className="text-xs uppercase tracking-widest text-neutral-700">
              {messName || "2nd Home"} · Mess Settlement Statement
            </p>
            <h1 className="font-display text-2xl font-semibold text-black mt-1">
              Cycle #{summary.cycleNumber}
              {summary.label ? ` — ${summary.label}` : ""}
            </h1>
          </div>
          <div className="text-right text-xs font-mono text-black">
            <p>
              <strong>Manager:</strong> {summary.manager.name}
            </p>
            <p>
              <strong>Period:</strong> {new Date(summary.startDate).toLocaleDateString()} –{" "}
              {summary.endDate ? new Date(summary.endDate).toLocaleDateString() : "Present"}
            </p>
            <p>
              <strong>Status:</strong> {summary.isClosed ? "Closed" : "Active"}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-3 mb-6">
          <div className="border border-neutral-400 rounded p-3 bg-white">
            <p className="text-[10px] uppercase tracking-wider text-neutral-700">Meal Rate</p>
            <p className="font-mono text-lg font-semibold text-black">{money(summary.mealRate)}</p>
          </div>
          <div className="border border-neutral-400 rounded p-3 bg-white">
            <p className="text-[10px] uppercase tracking-wider text-neutral-700">Total Meals</p>
            <p className="font-mono text-lg font-semibold text-black">{summary.totalMeals}</p>
          </div>
          <div className="border border-neutral-400 rounded p-3 bg-white">
            <p className="text-[10px] uppercase tracking-wider text-neutral-700">Total Expense</p>
            <p className="font-mono text-lg font-semibold text-black">
              {money(summary.totalExpense)}
            </p>
          </div>
          <div className="border border-neutral-400 rounded p-3 bg-white">
            <p className="text-[10px] uppercase tracking-wider text-neutral-700">Cash in Hand</p>
            <p className="font-mono text-lg font-semibold text-black">
              {money(summary.cashInHand)}
            </p>
          </div>
        </div>

        <h2 className="text-xs uppercase tracking-widest text-neutral-800 font-semibold mb-2">
          Every member&apos;s balance
        </h2>
        <table className="w-full text-xs border-collapse border border-black mb-6 text-black">
          <thead>
            <tr className="bg-neutral-100 border-b border-black text-left">
              <th className="p-2 border-r border-neutral-400">Member</th>
              <th className="p-2 border-r border-neutral-400 text-right">Opening</th>
              <th className="p-2 border-r border-neutral-400 text-right">Meals</th>
              <th className="p-2 border-r border-neutral-400 text-right">Total Cost</th>
              <th className="p-2 border-r border-neutral-400 text-right">Deposit</th>
              <th className="p-2 text-right">Balance</th>
            </tr>
          </thead>
          <tbody className="font-mono">
            {summary.perMember.map((m) => (
              <tr key={m.userId} className="border-b border-neutral-300">
                <td className="p-2 border-r border-neutral-300 font-body">{m.name}</td>
                <td className="p-2 border-r border-neutral-300 text-right">
                  {money(m.openingBalance)}
                </td>
                <td className="p-2 border-r border-neutral-300 text-right">{m.meals}</td>
                <td className="p-2 border-r border-neutral-300 text-right">{money(m.totalCost)}</td>
                <td className="p-2 border-r border-neutral-300 text-right">
                  {money(m.openingBalance + m.deposit)}
                </td>
                <td className="p-2 text-right font-semibold">{money(m.balance)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot className="font-mono font-semibold bg-neutral-100 border-t border-black">
            <tr>
              <td className="p-2 border-r border-neutral-400 font-body">Total</td>
              <td className="p-2 border-r border-neutral-400 text-right">
                {money(balanceTotals.opening)}
              </td>
              <td className="p-2 border-r border-neutral-400 text-right">{balanceTotals.meals}</td>
              <td className="p-2 border-r border-neutral-400 text-right">
                {money(balanceTotals.totalCost)}
              </td>
              <td className="p-2 border-r border-neutral-400 text-right">
                {money(balanceTotals.deposit)}
              </td>
              <td className="p-2 text-right">{money(balanceTotals.balance)}</td>
            </tr>
          </tfoot>
        </table>

        {/* Meals Section */}
        <h2 className="text-xs uppercase tracking-widest text-neutral-800 font-semibold mb-2">
          Meals
        </h2>
        {mealData.memberBreakdown.length === 0 ? (
          <p className="text-xs text-neutral-600 mb-6">No meals recorded in this cycle.</p>
        ) : (
          <>
            <table className="w-full text-xs border-collapse border border-black mb-4 text-black">
              <thead>
                <tr className="bg-neutral-100 border-b border-black text-left">
                  <th className="p-2 border-r border-neutral-400">Member</th>
                  <th className="p-2 border-r border-neutral-400 text-right">Breakfast</th>
                  <th className="p-2 border-r border-neutral-400 text-right">Lunch</th>
                  <th className="p-2 border-r border-neutral-400 text-right">Dinner</th>
                  <th className="p-2 text-right">Total Meals</th>
                </tr>
              </thead>
              <tbody className="font-mono">
                {mealData.memberBreakdown.map((m) => (
                  <tr key={m.userId} className="border-b border-neutral-300">
                    <td className="p-2 border-r border-neutral-300 font-body">{m.name}</td>
                    <td className="p-2 border-r border-neutral-300 text-right">{m.breakfast}</td>
                    <td className="p-2 border-r border-neutral-300 text-right">{m.lunch}</td>
                    <td className="p-2 border-r border-neutral-300 text-right">{m.dinner}</td>
                    <td className="p-2 text-right font-semibold">{m.total}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="font-mono font-semibold bg-neutral-100 border-t border-black">
                <tr>
                  <td className="p-2 border-r border-neutral-400 font-body">Total</td>
                  <td className="p-2 border-r border-neutral-400 text-right">
                    {mealData.totalsBld.breakfast}
                  </td>
                  <td className="p-2 border-r border-neutral-400 text-right">
                    {mealData.totalsBld.lunch}
                  </td>
                  <td className="p-2 border-r border-neutral-400 text-right">
                    {mealData.totalsBld.dinner}
                  </td>
                  <td className="p-2 text-right">{mealData.totalsBld.total}</td>
                </tr>
              </tfoot>
            </table>

            {chronologicalDates.length > 0 && mealData.rows.length <= 10 && (
              <table className="w-full text-[11px] border-collapse border border-black mb-6 text-black">
                <thead>
                  <tr className="bg-neutral-100 border-b border-black text-left">
                    <th className="px-2 py-1.5 border-r border-neutral-400">Date</th>
                    {mealData.rows.map((m) => (
                      <th
                        key={m.userId}
                        className="px-2 py-1.5 border-r border-neutral-400 text-right"
                      >
                        {m.name.split(" ")[0]}
                      </th>
                    ))}
                    <th className="px-2 py-1.5 text-right">Day Total</th>
                  </tr>
                </thead>
                <tbody className="font-mono">
                  {chronologicalDates.map((d) => (
                    <tr key={d} className="border-b border-neutral-300">
                      <td className="px-2 py-1 border-r border-neutral-300 whitespace-nowrap">
                        {new Date(`${d}T00:00:00`).toLocaleDateString()}
                      </td>
                      {mealData.rows.map((m) => (
                        <td
                          key={m.userId}
                          className="px-2 py-1 border-r border-neutral-300 text-right"
                        >
                          {m.pointsByDate[d] ?? 0}
                        </td>
                      ))}
                      <td className="px-2 py-1 text-right font-semibold">
                        {mealData.dailyTotals[d] ?? 0}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="font-mono font-semibold bg-neutral-100 border-t border-black">
                  <tr>
                    <td className="px-2 py-1.5 border-r border-neutral-400 font-body">Total</td>
                    {mealData.rows.map((m) => (
                      <td
                        key={m.userId}
                        className="px-2 py-1.5 border-r border-neutral-400 text-right"
                      >
                        {m.total}
                      </td>
                    ))}
                    <td className="px-2 py-1.5 text-right">{mealData.grandTotal}</td>
                  </tr>
                </tfoot>
              </table>
            )}
          </>
        )}

        {/* Expenses Section */}
        <h2 className="text-xs uppercase tracking-widest text-neutral-800 font-semibold mb-2">
          Expenses
        </h2>
        {expenses.length === 0 ? (
          <p className="text-xs text-neutral-600 mb-6">No expenses logged in this cycle.</p>
        ) : (
          <table className="w-full text-xs border-collapse border border-black mb-6 text-black">
            <thead>
              <tr className="bg-neutral-100 border-b border-black text-left">
                <th className="p-2 border-r border-neutral-400">Date</th>
                <th className="p-2 border-r border-neutral-400">Type</th>
                <th className="p-2 border-r border-neutral-400">Recorded By</th>
                <th className="p-2 border-r border-neutral-400">Description</th>
                <th className="p-2 text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              {expenses.map((e) => (
                <tr key={e.id} className="border-b border-neutral-300">
                  <td className="p-2 border-r border-neutral-300 font-mono whitespace-nowrap">
                    {new Date(e.date).toLocaleDateString()}
                  </td>
                  <td className="p-2 border-r border-neutral-300 font-mono">{e.type}</td>
                  <td className="p-2 border-r border-neutral-300">
                    {e.recordedBy?.name || "—"}
                  </td>
                  <td className="p-2 border-r border-neutral-300">{e.description || "—"}</td>
                  <td className="p-2 text-right font-mono whitespace-nowrap">
                    {money(e.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="font-mono font-semibold bg-neutral-100 border-t border-black">
              <tr>
                <td colSpan={4} className="p-2 border-r border-neutral-400 font-body">
                  Total Expense
                </td>
                <td className="p-2 text-right">{money(expenseTotal)}</td>
              </tr>
            </tfoot>
          </table>
        )}

        {/* Deposits Section */}
        <h2 className="text-xs uppercase tracking-widest text-neutral-800 font-semibold mb-2">
          Deposits
        </h2>
        {depositData.rows.length === 0 ? (
          <p className="text-xs text-neutral-600 mb-6">No deposits recorded in this cycle.</p>
        ) : (
          <table className="w-full text-xs border-collapse border border-black mb-8 text-black">
            <thead>
              <tr className="bg-neutral-100 border-b border-black text-left">
                <th className="p-2 border-r border-neutral-400">Member</th>
                {depositData.columnsList.map((col) => (
                  <th key={col} className="p-2 border-r border-neutral-400 text-right">
                    {col === OPENING_COL_KEY ? "Opening" : col}
                  </th>
                ))}
                <th className="p-2 text-right">Total Deposit</th>
              </tr>
            </thead>
            <tbody className="font-mono">
              {depositData.rows.map((m) => (
                <tr key={m.userId} className="border-b border-neutral-300">
                  <td className="p-2 border-r border-neutral-300 font-body">{m.name}</td>
                  {depositData.columnsList.map((col) => {
                    const val =
                      col === OPENING_COL_KEY
                        ? m.openingBalance
                        : (m.cellsByColumn[col]?.amount ?? 0);
                    return (
                      <td key={col} className="p-2 border-r border-neutral-300 text-right">
                        {money(val)}
                      </td>
                    );
                  })}
                  <td className="p-2 text-right font-semibold">{money(m.total)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="font-mono font-semibold bg-neutral-100 border-t border-black">
              <tr>
                <td className="p-2 border-r border-neutral-400 font-body">Total</td>
                {depositData.columnsList.map((col) => {
                  const val =
                    col === OPENING_COL_KEY
                      ? depositData.openingTotal
                      : (depositData.columnTotals[col] ?? 0);
                  return (
                    <td key={col} className="p-2 border-r border-neutral-400 text-right">
                      {money(val)}
                    </td>
                  );
                })}
                <td className="p-2 text-right">{money(depositData.grandTotal)}</td>
              </tr>
            </tfoot>
          </table>
        )}

        <div className="flex justify-between items-end pt-8 text-xs text-neutral-700 break-inside-avoid">
          <p>Generated by 2nd Home · {new Date().toLocaleDateString()}</p>
          <div className="text-center text-black">
            <div className="w-40 border-t border-black mb-1" />
            <p>Manager Signature ({summary.manager.name})</p>
          </div>
        </div>
      </div>
    </>
  );
}
