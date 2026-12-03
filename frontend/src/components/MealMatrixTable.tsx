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
import { DatePicker } from "@/components/ui/date-picker";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import { useIsMobile } from "@/lib/useIsMobile";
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

const DESKTOP_DATES_PER_PAGE = 5;
const MOBILE_DATES_PER_PAGE = 2;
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
  const [mobileSelectedDate, setMobileSelectedDate] = useState("");
  const [editMode, setEditMode] = useState(false);
  // Keyed by `${date}::${userId}` -> string value
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [newDate, setNewDate] = useState(todayIsoDate);
  const [addingDate, setAddingDate] = useState(false);

  const isMobile = useIsMobile();
  const datesPerPage = isMobile ? MOBILE_DATES_PER_PAGE : DESKTOP_DATES_PER_PAGE;
  const activeMobileDate =
    mobileSelectedDate && dates.includes(mobileSelectedDate)
      ? mobileSelectedDate
      : (dates[0] ?? "");

  const totalDatePages = Math.max(1, Math.ceil(dates.length / datesPerPage));
  const safeDatePage = Math.min(datePage, totalDatePages - 1);

  const visibleDates = useMemo(() => {
    const start = safeDatePage * datesPerPage;
    return dates.slice(start, start + datesPerPage);
  }, [dates, safeDatePage, datesPerPage]);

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
    } catch {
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

  const startIdx = safeDatePage * datesPerPage + 1;
  const endIdx = Math.min((safeDatePage + 1) * datesPerPage, dates.length);
  const canToggleEdit = isManager && isCycleOpen && dates.length > 0;

  return (
    <>
      <Card className="overflow-hidden">
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
          <CardTitle>Cycle #{cycleNumber} · Daily Meal Points</CardTitle>

          <div className="flex flex-wrap items-center gap-2">
            {!isMobile && dates.length > datesPerPage && (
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
          <p className="pl-6 sm:pl-8 pr-4 sm:pr-6 pb-6 text-sm text-muted">
            No dates added to this cycle yet.{" "}
            {isManager && isCycleOpen && "Use + Add date above to start recording."}
          </p>
        ) : isMobile ? (
          <div>
            <div className="pl-6 pr-4 pb-3 flex items-center gap-2">
              <Select value={activeMobileDate} onValueChange={setMobileSelectedDate}>
                <SelectTrigger aria-label="Select meal date" className="w-full h-10 bg-white/70 font-mono text-sm">
                  <SelectValue placeholder="Select date" />
                </SelectTrigger>
                <SelectContent>
                  {dates.map((iso) => (
                    <SelectItem key={iso} value={iso} className="font-mono">
                      {new Date(`${iso}T00:00:00Z`).toLocaleDateString(undefined, {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                        timeZone: "UTC",
                      })}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {isManager && isCycleOpen && editMode && activeMobileDate && (
                <ActionTooltip label={`Delete ${formatDate(activeMobileDate)}`}>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label={`Delete ${formatDate(activeMobileDate)}`}
                    onClick={() => setDeleteTarget(activeMobileDate)}
                    className="shrink-0 text-brick border-brick/40 hover:bg-brick-soft/30"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </ActionTooltip>
              )}
            </div>

            <div className="pl-2">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-paper-line text-muted">
                    <th
                      scope="col"
                      className="pl-5 pr-3 py-2.5 text-left font-medium text-xs uppercase tracking-wider"
                    >
                      Member
                    </th>
                    <th
                      scope="col"
                      className="pl-3 pr-5 py-2.5 text-right font-medium text-xs uppercase tracking-wider font-mono"
                    >
                      {formatDate(activeMobileDate)}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => {
                    const key = `${activeMobileDate}::${row.userId}`;
                    const pts = row.pointsByDate[activeMobileDate] ?? 0;
                    return (
                      <tr key={row.userId} className="border-b border-paper-line last:border-0">
                        <td className="pl-5 pr-3 py-3 text-left">
                          <div className="font-medium text-ink">
                            {row.name}
                            {row.userId === currentUserId && (
                              <span className="ml-1.5 text-xs text-muted font-normal">(you)</span>
                            )}
                          </div>
                          <span className="block font-mono text-[11px] font-medium text-teal-deep tabular-nums mt-0.5">
                            Total: {Math.round(row.total * 100) / 100}
                          </span>
                        </td>
                        <td className="pl-3 pr-5 py-3 text-right">
                          {editMode && isManager && isCycleOpen ? (
                            <input
                              type="number"
                              min="0"
                              step="0.5"
                              aria-label={`${row.name} meal points on ${activeMobileDate}`}
                              value={drafts[key] ?? String(pts)}
                              onChange={(e) =>
                                setDrafts((prev) => ({ ...prev, [key]: e.target.value }))
                              }
                              className="w-20 rounded border border-teal bg-white px-2 py-1 text-right font-mono text-sm text-ink focus:outline-hidden"
                            />
                          ) : (
                            <span
                              className={`font-mono tabular-nums ${
                                pts > 0 ? "text-ink" : "text-muted"
                              }`}
                            >
                              {pts}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="bg-paper-warm/50 font-medium border-t border-paper-line">
                    <td className="bg-paper-warm pl-5 pr-3 py-3 text-xs uppercase tracking-wider text-ink">
                      Daily Total
                    </td>
                    <td className="bg-paper-warm pl-3 pr-5 py-3 text-right font-mono font-semibold text-teal-deep tabular-nums">
                      {Math.round((dailyTotals[activeMobileDate] ?? 0) * 100) / 100}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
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
                          className={`py-2.5 font-medium text-xs uppercase tracking-wider whitespace-nowrap ${
                            isFirst
                              ? "sm:sticky sm:left-0 sm:z-10 bg-paper pl-5 pr-3 sm:pl-6 text-left"
                              : isLast
                                ? "sm:sticky sm:right-0 sm:z-10 bg-paper pl-3 pr-5 sm:pr-6 text-right"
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
                          className={`py-3 whitespace-nowrap ${
                            isFirst
                              ? "sm:sticky sm:left-0 sm:z-10 bg-paper pl-5 pr-3 sm:pl-6 text-left"
                              : isLast
                                ? "sm:sticky sm:right-0 sm:z-10 bg-paper pl-3 pr-5 sm:pr-6 text-right"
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
                  <td className="sm:sticky sm:left-0 sm:z-10 bg-paper-warm pl-5 pr-3 sm:pl-6 py-3 text-xs uppercase tracking-wider text-ink whitespace-nowrap">
                    Daily Total
                  </td>
                  {visibleDates.map((iso) => (
                    <td
                      key={`total_${iso}`}
                      className="px-3 py-3 text-right font-mono font-semibold text-ink whitespace-nowrap"
                    >
                      {Math.round((dailyTotals[iso] ?? 0) * 100) / 100}
                    </td>
                  ))}
                  <td className="sm:sticky sm:right-0 sm:z-10 bg-paper-warm pl-3 pr-5 sm:pr-6 py-3 text-right font-mono font-semibold text-teal-deep whitespace-nowrap">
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
              } catch {
                // Parent handles actionError / demo read-only notification
              } finally {
                setAddOpen(false);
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
              <label className="block text-xs uppercase tracking-widest text-muted mb-1.5">
                Date
              </label>
              <DatePicker
                value={newDate}
                onChange={setNewDate}
                ariaLabel="Meal date"
                className="h-10"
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
