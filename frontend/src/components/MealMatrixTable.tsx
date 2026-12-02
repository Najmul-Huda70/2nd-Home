"use client";

import { useMemo, useState } from "react";
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  useReactTable,
} from "@tanstack/react-table";
import { Check, ChevronLeft, ChevronRight, Pencil, Plus, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { ActionTooltip } from "@/components/ui/tooltip";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import type { Role } from "@/lib/types";

export interface MemberPointRow {
  userId: string;
  name: string;
  role: Role;
  pointsByDate: Record<string, number>;
  total: number;
}

interface MealMatrixTableProps {
  cycleNumber: number;
  isCycleOpen: boolean;
  isManager: boolean;
  currentUserId: string;
  dates: string[];
  rows: MemberPointRow[];
  dailyTotals: Record<string, number>;
  grandTotal: number;
  onSaveEdits: (
    updatesByDate: Array<{ date: string; entries: Array<{ userId: string; points: number }> }>
  ) => Promise<void>;
  onAddDate: (date: string) => Promise<void>;
  onDeleteDate: (date: string) => Promise<void>;
}

const DATES_PER_PAGE = 5;
const columnHelper = createColumnHelper<MemberPointRow>();

function todayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

function formatDate(iso: string) {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString(undefined, {
    day: "2-digit",
    month: "short",
    timeZone: "UTC",
  });
}

export default function MealMatrixTable({
  cycleNumber,
  isCycleOpen,
  isManager,
  currentUserId,
  dates,
  rows,
  dailyTotals,
  grandTotal,
  onSaveEdits,
  onAddDate,
  onDeleteDate,
}: MealMatrixTableProps) {
  const [datePage, setDatePage] = useState(0);
  const [editMode, setEditMode] = useState(false);
  // Keyed by `${date}::${userId}` -> string value
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [newDate, setNewDate] = useState(todayIsoDate);
  const [addingDate, setAddingDate] = useState(false);

  const totalDatePages = Math.max(1, Math.ceil(dates.length / DATES_PER_PAGE));
  const safeDatePage = Math.min(datePage, totalDatePages - 1);

  const visibleDates = useMemo(() => {
    const start = safeDatePage * DATES_PER_PAGE;
    return dates.slice(start, start + DATES_PER_PAGE);
  }, [dates, safeDatePage]);

  function enterEditMode() {
    const initial: Record<string, string> = {};
    for (const row of rows) {
      for (const d of dates) {
        initial[`${d}::${row.userId}`] = String(row.pointsByDate[d] ?? 0);
      }
    }
    setDrafts(initial);
    setEditMode(true);
  }

  function cancelEditMode() {
    setEditMode(false);
    setDrafts({});
  }

  async function saveAllEdits() {
    if (!isManager) return;
    setSaving(true);
    try {
      const changedDates = new Map<string, Array<{ userId: string; points: number }>>();
      for (const d of dates) {
        let dateChanged = false;
        const entries: Array<{ userId: string; points: number }> = [];
        for (const row of rows) {
          const key = `${d}::${row.userId}`;
          const nextVal = Math.max(0, Number(drafts[key] ?? row.pointsByDate[d] ?? 0));
          const prevVal = row.pointsByDate[d] ?? 0;
          if (nextVal !== prevVal) dateChanged = true;
          entries.push({ userId: row.userId, points: nextVal });
        }
        if (dateChanged) {
          changedDates.set(d, entries);
        }
      }

      if (changedDates.size > 0) {
        await onSaveEdits(
          Array.from(changedDates.entries()).map(([date, entries]) => ({ date, entries }))
        );
      }
      setEditMode(false);
      setDrafts({});
    } finally {
      setSaving(false);
    }
  }

  const columns = useMemo(() => {
    const memberCol = columnHelper.accessor("name", {
      id: "member",
      header: () => <span>Member</span>,
      cell: (info) => {
        const row = info.row.original;
        return (
          <div className="whitespace-nowrap">
            <span className="font-body font-medium text-ink">{row.name}</span>
            {row.userId === currentUserId && (
              <span className="ml-1.5 text-xs text-muted">(you)</span>
            )}
          </div>
        );
      },
    });

    const dateCols = visibleDates.map((iso) =>
      columnHelper.display({
        id: `date_${iso}`,
        header: () => (
          <div className="inline-flex items-center justify-end gap-1 whitespace-nowrap">
            <span>{formatDate(iso)}</span>
            {editMode && isManager && isCycleOpen && (
              <ActionTooltip label={`Delete ${formatDate(iso)}`}>
                <button
                  type="button"
                  aria-label={`Delete ${iso}`}
                  onClick={() => setDeleteTarget(iso)}
                  className="rounded p-0.5 text-brick hover:bg-brick-soft/40 transition-colors cursor-pointer"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </ActionTooltip>
            )}
          </div>
        ),
        cell: (info) => {
          const row = info.row.original;
          const canEditCell = editMode && isCycleOpen && isManager;
          const val = row.pointsByDate[iso] ?? 0;
          const key = `${iso}::${row.userId}`;

          if (canEditCell) {
            return (
              <input
                type="number"
                min="0"
                step="0.5"
                aria-label={`${row.name} points on ${iso}`}
                value={drafts[key] ?? String(val)}
                onChange={(e) => setDrafts((prev) => ({ ...prev, [key]: e.target.value }))}
                className="w-16 rounded border border-teal bg-white px-2 py-1 text-right font-mono text-xs text-ink focus:outline-hidden"
              />
            );
          }

          return (
            <span className={`font-mono text-sm ${val === 0 ? "text-muted" : "text-ink"}`}>
              {val}
            </span>
          );
        },
      })
    );

    const totalCol = columnHelper.accessor("total", {
      id: "total",
      header: () => <span>Total</span>,
      cell: (info) => (
        <span className="font-mono font-semibold text-teal-deep">
          {Math.round(info.getValue() * 100) / 100}
        </span>
      ),
    });

    return [memberCol, ...dateCols, totalCol];
  }, [visibleDates, editMode, drafts, isManager, isCycleOpen, currentUserId]);

  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data: rows,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  const startIdx = safeDatePage * DATES_PER_PAGE + 1;
  const endIdx = Math.min((safeDatePage + 1) * DATES_PER_PAGE, dates.length);
  const canToggleEdit = isManager && isCycleOpen && dates.length > 0;

  return (
    <>
      <Card className="overflow-hidden">
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
          <CardTitle>Cycle #{cycleNumber} · Daily Meal Points</CardTitle>

          <div className="flex flex-wrap items-center gap-2">
            {dates.length > DATES_PER_PAGE && (
              <div className="flex items-center gap-1.5 mr-2">
                <span className="text-xs font-mono text-muted">
                  Dates {startIdx}–{endIdx} of {dates.length}
                </span>
                <ActionTooltip label="Newer dates">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 w-8 p-0"
                    disabled={safeDatePage === 0}
                    aria-label="Newer date columns"
                    onClick={() => setDatePage((p) => Math.max(0, p - 1))}
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                </ActionTooltip>
                <ActionTooltip label="Older dates">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 w-8 p-0"
                    disabled={safeDatePage >= totalDatePages - 1}
                    aria-label="Older date columns"
                    onClick={() => setDatePage((p) => Math.min(totalDatePages - 1, p + 1))}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </ActionTooltip>
              </div>
            )}

            {isManager && isCycleOpen && !editMode && (
              <ActionTooltip label="Add date">
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label="Add date"
                  onClick={() => {
                    setNewDate(todayIsoDate());
                    setAddOpen(true);
                  }}
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </ActionTooltip>
            )}

            {canToggleEdit &&
              (editMode ? (
                <>
                  <ActionTooltip label="Save changes">
                    <Button
                      type="button"
                      variant="secondary"
                      size="icon"
                      disabled={saving}
                      aria-label="Save changes"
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
                      disabled={saving}
                      aria-label="Cancel edit mode"
                      onClick={cancelEditMode}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </ActionTooltip>
                </>
              ) : (
                <ActionTooltip label="Edit meal points">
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
              ))}
          </div>
        </CardHeader>

        {dates.length === 0 ? (
          <p className="pl-8 pr-6 pb-6 text-sm text-muted">
            No dates added to this cycle yet.{" "}
            {isManager && isCycleOpen && "Use + Add date above to start recording."}
          </p>
        ) : (
          <div className="overflow-x-auto pl-2">
            <table className="w-full text-sm">
              <thead>
                {table.getHeaderGroups().map((hg) => (
                  <tr key={hg.id} className="border-b border-paper-line text-muted">
                    {hg.headers.map((header, idx) => {
                      const isFirst = idx === 0;
                      const isLast = idx === hg.headers.length - 1;
                      return (
                        <th
                          key={header.id}
                          scope="col"
                          className={`py-2.5 font-medium text-xs uppercase tracking-wider ${
                            isFirst
                              ? "sticky left-0 z-10 bg-paper pl-6 pr-3 text-left"
                              : isLast
                                ? "sticky right-0 z-10 bg-paper pl-3 pr-6 text-right"
                                : "px-3 text-right"
                          }`}
                        >
                          {flexRender(header.column.columnDef.header, header.getContext())}
                        </th>
                      );
                    })}
                  </tr>
                ))}
              </thead>
              <tbody>
                {table.getRowModel().rows.map((row) => (
                  <tr key={row.id} className="border-b border-paper-line">
                    {row.getVisibleCells().map((cell, idx) => {
                      const isFirst = idx === 0;
                      const isLast = idx === row.getVisibleCells().length - 1;
                      return (
                        <td
                          key={cell.id}
                          className={`py-3 ${
                            isFirst
                              ? "sticky left-0 z-10 bg-paper pl-6 pr-3 text-left"
                              : isLast
                                ? "sticky right-0 z-10 bg-paper pl-3 pr-6 text-right"
                                : "px-3 text-right"
                          }`}
                        >
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-paper-warm/50 font-medium border-t border-paper-line">
                  <td className="sticky left-0 z-10 bg-paper-warm/90 pl-6 pr-3 py-3 text-xs uppercase tracking-wider text-ink">
                    Daily Total
                  </td>
                  {visibleDates.map((iso) => (
                    <td
                      key={`total_${iso}`}
                      className="px-3 py-3 text-right font-mono font-semibold text-ink"
                    >
                      {Math.round((dailyTotals[iso] ?? 0) * 100) / 100}
                    </td>
                  ))}
                  <td className="sticky right-0 z-10 bg-paper-warm/90 pl-3 pr-6 py-3 text-right font-mono font-semibold text-teal-deep">
                    {Math.round(grandTotal * 100) / 100}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </Card>

      <AlertDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete date column ({deleteTarget})?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove all members&apos; meal points recorded on{" "}
              <strong>{deleteTarget}</strong> in this cycle.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-brick text-paper hover:opacity-90"
              onClick={async () => {
                if (!deleteTarget) return;
                const target = deleteTarget;
                setDeleteTarget(null);
                await onDeleteDate(target);
              }}
            >
              Delete date
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={addOpen} onOpenChange={setAddOpen}>
        <AlertDialogContent>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!newDate) return;
              setAddingDate(true);
              try {
                await onAddDate(newDate);
                setAddOpen(false);
              } finally {
                setAddingDate(false);
              }
            }}
          >
            <AlertDialogHeader>
              <AlertDialogTitle>Add meal date</AlertDialogTitle>
              <AlertDialogDescription>
                Select a date to add a new column with 0 points for all approved members.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <div className="mt-4">
              <label
                htmlFor="add-meal-date-input"
                className="block text-xs uppercase tracking-widest text-muted mb-1.5"
              >
                Date
              </label>
              <input
                id="add-meal-date-input"
                type="date"
                required
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                className="w-full h-10 rounded-card border border-paper-line bg-white/70 px-3 text-sm font-mono text-ink focus:border-teal outline-hidden"
              />
            </div>
            <AlertDialogFooter>
              <AlertDialogCancel type="button" disabled={addingDate}>
                Cancel
              </AlertDialogCancel>
              <Button type="submit" disabled={addingDate || !newDate}>
                {addingDate ? "Adding…" : "Add date"}
              </Button>
            </AlertDialogFooter>
          </form>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
