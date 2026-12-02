"use client";

import dynamic from "next/dynamic";
import { useMemo } from "react";
import StatCard from "@/components/StatCard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { MessSummary } from "@/lib/types";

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
}

export default function CycleStatementView({
  summary,
  messName,
  currentUserId,
  loading = false,
}: CycleStatementViewProps) {
  const myRow = useMemo(
    () => (currentUserId ? summary.perMember.find((m) => m.userId === currentUserId) : undefined),
    [summary, currentUserId]
  );

  return (
    <>
      <div className={`print:hidden ${loading ? "opacity-80 transition-opacity" : ""}`}>
        <section aria-labelledby="cycle-glance-heading" className="mb-6">
          <Card>
            <CardHeader>
              <CardTitle id="cycle-glance-heading">
                Cycle #{summary.cycleNumber}, at a glance
              </CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 sm:grid-cols-4 gap-4">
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
              <CardHeader>
                <CardTitle id="your-ledger-heading">Your ledger</CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-2 sm:grid-cols-4 gap-4">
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

        <MemberBalanceTable
          key={`balances-${summary.cycleId}`}
          cycleNumber={summary.cycleNumber}
          members={summary.perMember}
        />

        {currentUserId && (
          <CycleRecordsTabs
            key={`records-${summary.cycleId}`}
            cycleId={summary.cycleId}
            cycleNumber={summary.cycleNumber}
            currentUserId={currentUserId}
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
        <table className="w-full text-xs border-collapse border border-black mb-8 text-black">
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
        </table>

        <div className="flex justify-between items-end pt-8 text-xs text-neutral-700">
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
