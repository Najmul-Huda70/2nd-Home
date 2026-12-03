"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { OPENING_COL_KEY, type MemberDepositRow } from "@/components/DepositMatrixTable";
import type { MemberPointRow } from "@/components/MealMatrixTable";

function money(n: number) {
  return `৳${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function MobileMealHistoryView({
  rows,
  dates,
  currentUserId,
}: {
  rows: MemberPointRow[];
  dates: string[];
  currentUserId: string;
}) {
  const [selectedMemberId, setSelectedMemberId] = useState("");

  const activeMemberId =
    selectedMemberId && rows.some((r) => r.userId === selectedMemberId)
      ? selectedMemberId
      : (rows.find((r) => r.userId === currentUserId)?.userId ?? rows[0]?.userId ?? "");
  const memberRow = rows.find((r) => r.userId === activeMemberId);

  return (
    <div className="space-y-3">
      <Select value={activeMemberId} onValueChange={setSelectedMemberId}>
        <SelectTrigger
          aria-label="Select member for meal history"
          className="w-full h-10 bg-white/70"
        >
          <SelectValue placeholder="Select member" />
        </SelectTrigger>
        <SelectContent>
          {rows.map((r) => (
            <SelectItem key={r.userId} value={r.userId}>
              {r.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {memberRow && (
        <Card className="overflow-hidden">
          <CardHeader className="flex flex-row items-center justify-between gap-2 px-5">
            <CardTitle className="truncate">{memberRow.name}</CardTitle>
            <span className="font-mono text-sm font-semibold text-teal-deep tabular-nums whitespace-nowrap">
              {Math.round(memberRow.total * 100) / 100} meals
            </span>
          </CardHeader>
          <CardContent className="px-5 pb-3 pt-0">
            {dates.length === 0 ? (
              <p className="text-sm text-muted py-2">No meal dates in this cycle.</p>
            ) : (
              <div className="divide-y divide-paper-line/70">
                {dates.map((iso) => {
                  const pts = memberRow.pointsByDate[iso] ?? 0;
                  const label = new Date(`${iso}T00:00:00Z`).toLocaleDateString(undefined, {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                    timeZone: "UTC",
                  });
                  return (
                    <div key={iso} className="py-2.5 flex items-center justify-between text-sm">
                      <span className="font-mono text-xs text-muted">{label}</span>
                      <span
                        className={`font-mono font-medium tabular-nums ${
                          pts > 0 ? "text-ink" : "text-muted"
                        }`}
                      >
                        {pts}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export function MobileDepositHistoryView({
  rows,
  columnsList,
  currentUserId,
}: {
  rows: MemberDepositRow[];
  columnsList: string[];
  currentUserId: string;
}) {
  const [selectedMemberId, setSelectedMemberId] = useState("");

  const activeMemberId =
    selectedMemberId && rows.some((r) => r.userId === selectedMemberId)
      ? selectedMemberId
      : (rows.find((r) => r.userId === currentUserId)?.userId ?? rows[0]?.userId ?? "");
  const memberRow = rows.find((r) => r.userId === activeMemberId);

  return (
    <div className="space-y-3">
      <Select value={activeMemberId} onValueChange={setSelectedMemberId}>
        <SelectTrigger
          aria-label="Select member for deposit history"
          className="w-full h-10 bg-white/70"
        >
          <SelectValue placeholder="Select member" />
        </SelectTrigger>
        <SelectContent>
          {rows.map((r) => (
            <SelectItem key={r.userId} value={r.userId}>
              {r.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {memberRow && (
        <Card className="overflow-hidden">
          <CardHeader className="flex flex-row items-center justify-between gap-2 px-5">
            <CardTitle className="truncate">{memberRow.name}</CardTitle>
            <span className="font-mono text-sm font-semibold text-teal-deep tabular-nums whitespace-nowrap">
              {money(memberRow.total)}
            </span>
          </CardHeader>
          <CardContent className="px-5 pb-3 pt-0">
            {columnsList.length === 0 ? (
              <p className="text-sm text-muted py-2">No deposits in this cycle.</p>
            ) : (
              <div className="divide-y divide-paper-line/70">
                {columnsList.map((col) => {
                  const isOpening = col === OPENING_COL_KEY;
                  const amt = isOpening
                    ? memberRow.openingBalance
                    : (memberRow.cellsByColumn[col]?.amount ?? 0);
                  const dateIso = isOpening ? undefined : memberRow.cellsByColumn[col]?.date;
                  return (
                    <div
                      key={col}
                      className="py-2.5 flex items-center justify-between gap-3 text-sm"
                    >
                      <div>
                        <span className="text-ink font-medium">
                          {isOpening ? "Opening Balance" : col}
                        </span>
                        {dateIso && (
                          <span className="block font-mono text-[11px] text-muted">
                            {new Date(dateIso).toLocaleDateString()}
                          </span>
                        )}
                      </div>
                      <span className="font-mono font-medium text-ink tabular-nums">
                        {money(amt)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
