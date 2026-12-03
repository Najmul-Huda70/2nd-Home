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

export interface DepositCellData {
  amount: number;
  date: string;
}

export interface MemberDepositRow {
  userId: string;
  name: string;
  role: Role;
  openingBalance: number;
  cellsByColumn: Record<string, DepositCellData>;
  total: number;
}

interface DepositMatrixTableProps {
  cycleNumber: number;
  isCycleOpen: boolean;
  isManager: boolean;
  currentUserId: string;
  openingTotal: number;
  columnsList: string[];
  rows: MemberDepositRow[];
  columnTotals: Record<string, number>;
  grandTotal: number;
  onAddColumn: (columnName: string) => Promise<void>;
  onSaveEdits: (
    renames: Array<{ from: string; to: string }>,
    updates: Array<{ userId: string; columnName: string; amount: number }>
  ) => Promise<void>;
  onDeleteColumn: (columnName: string) => Promise<void>;
}

const DESKTOP_COLS_PER_PAGE = 4;
const MOBILE_COLS_PER_PAGE = 2;
export const OPENING_COL_KEY = "__OPENING__";
const columnHelper = createColumnHelper<MemberDepositRow>();

function money(n: number) {
  return `৳${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatDate(iso: string) {
  return new Date(`${iso.slice(0, 10)}T00:00:00Z`).toLocaleDateString(undefined, {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export default function DepositMatrixTable({
  cycleNumber,
  isCycleOpen,
  isManager,
  currentUserId,
  openingTotal,
  columnsList,
  rows,
  columnTotals,
  grandTotal,
  onAddColumn,
  onSaveEdits,
  onDeleteColumn,
}: DepositMatrixTableProps) {
  const [colPage, setColPage] = useState(0);
  const [mobileSelectedCol, setMobileSelectedCol] = useState("");
  const [editMode, setEditMode] = useState(false);
  const [colRenames, setColRenames] = useState<Record<string, string>>({});
  const [cellDrafts, setCellDrafts] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  // Add column modal state
  const [addOpen, setAddOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [newColumnName, setNewColumnName] = useState("");

  const cashColumnsOnly = useMemo(
    () => columnsList.filter((c) => c !== OPENING_COL_KEY),
    [columnsList]
  );

  const isMobile = useIsMobile();
  const colsPerPage = isMobile ? MOBILE_COLS_PER_PAGE : DESKTOP_COLS_PER_PAGE;
  const activeMobileCol =
    mobileSelectedCol && columnsList.includes(mobileSelectedCol)
      ? mobileSelectedCol
      : (columnsList[0] ?? "");

  const totalColPages = Math.max(1, Math.ceil(columnsList.length / colsPerPage));
  const safeColPage = Math.min(colPage, totalColPages - 1);

  const visibleColumns = useMemo(() => {
    const start = safeColPage * colsPerPage;
    return columnsList.slice(start, start + colsPerPage);
  }, [columnsList, safeColPage, colsPerPage]);

  function openAddModal() {
    setNewColumnName(`Cash ${cashColumnsOnly.length + 1}`);
    setAddOpen(true);
  }

  function enterEditMode() {
    const rMap: Record<string, string> = {};
    const cMap: Record<string, string> = {};
    for (const col of cashColumnsOnly) {
      rMap[col] = col;
      for (const row of rows) {
        cMap[`${col}::${row.userId}`] = String(row.cellsByColumn[col]?.amount ?? 0);
      }
    }
    setColRenames(rMap);
    setCellDrafts(cMap);
    setEditMode(true);
  }

  function cancelEditMode() {
    setEditMode(false);
    setColRenames({});
    setCellDrafts({});
  }

  async function saveAllEdits() {
    setSaving(true);
    try {
      const renames: Array<{ from: string; to: string }> = [];
      for (const col of cashColumnsOnly) {
        const nextName = (colRenames[col] ?? col).trim();
        if (nextName && nextName !== col) {
          renames.push({ from: col, to: nextName });
        }
      }

      const renameLookup = new Map(renames.map((r) => [r.from, r.to]));
      const updates: Array<{ userId: string; columnName: string; amount: number }> = [];

      for (const col of cashColumnsOnly) {
        const effectiveCol = renameLookup.get(col) ?? col;
        for (const row of rows) {
          const prevAmount = row.cellsByColumn[col]?.amount ?? 0;
          const nextAmount = Math.max(0, Number(cellDrafts[`${col}::${row.userId}`] ?? prevAmount));
          if (nextAmount !== prevAmount) {
            updates.push({ userId: row.userId, columnName: effectiveCol, amount: nextAmount });
          }
        }
      }

      if (renames.length > 0 || updates.length > 0) {
        await onSaveEdits(renames, updates);
      }
      setEditMode(false);
      setColRenames({});
      setCellDrafts({});
    } catch {
      setEditMode(false);
      setColRenames({});
      setCellDrafts({});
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

    const cashCols = visibleColumns.map((colName) => {
      if (colName === OPENING_COL_KEY) {
        return columnHelper.accessor("openingBalance", {
          id: "opening",
          header: () => <span className="whitespace-nowrap">Opening</span>,
          cell: (info) => (
            <ActionTooltip label={`Carried forward from Cycle #${cycleNumber - 1}`}>
              <span className="font-mono text-sm text-muted cursor-default underline decoration-dotted decoration-paper-line underline-offset-4">
                {money(info.getValue())}
              </span>
            </ActionTooltip>
          ),
        });
      }

      return columnHelper.display({
        id: `col_${colName}`,
        header: () =>
          editMode && isManager && isCycleOpen ? (
            <div className="inline-flex items-center justify-end gap-1 whitespace-nowrap">
              <input
                type="text"
                aria-label={`Rename ${colName}`}
                value={colRenames[colName] ?? colName}
                onChange={(e) =>
                  setColRenames((prev) => ({ ...prev, [colName]: e.target.value }))
                }
                className="w-24 rounded border border-teal bg-white px-2 py-0.5 text-right font-mono text-xs text-ink normal-case focus:outline-hidden"
              />
              <ActionTooltip label={`Delete ${colName}`}>
                <button
                  type="button"
                  aria-label={`Delete ${colName}`}
                  onClick={() => setDeleteTarget(colName)}
                  className="rounded p-0.5 text-brick hover:bg-brick-soft/40 transition-colors cursor-pointer"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </ActionTooltip>
            </div>
          ) : (
            <span className="whitespace-nowrap">{colName}</span>
          ),
        cell: (info) => {
          const row = info.row.original;
          const cell = row.cellsByColumn[colName];
          const amount = cell?.amount ?? 0;
          const key = `${colName}::${row.userId}`;

          if (editMode && isManager && isCycleOpen) {
            return (
              <input
                type="number"
                min="0"
                step="1"
                aria-label={`${row.name} ${colName} amount`}
                value={cellDrafts[key] ?? String(amount)}
                onChange={(e) =>
                  setCellDrafts((prev) => ({ ...prev, [key]: e.target.value }))
                }
                className="w-20 rounded border border-teal bg-white px-2 py-1 text-right font-mono text-xs text-ink focus:outline-hidden"
              />
            );
          }

          if (!cell || amount === 0) {
            return <span className="font-mono text-sm text-muted">৳0</span>;
          }

          return (
            <ActionTooltip label={`Deposited on ${formatDate(cell.date)}`}>
              <span className="font-mono text-sm text-ink cursor-default underline decoration-dotted decoration-paper-line underline-offset-4">
                {money(amount)}
              </span>
            </ActionTooltip>
          );
        },
      });
    });

    const totalCol = columnHelper.accessor("total", {
      id: "total",
      header: () => <span>Total</span>,
      cell: (info) => (
        <span className="font-mono font-semibold text-teal-deep">{money(info.getValue())}</span>
      ),
    });

    return [memberCol, ...cashCols, totalCol];
  }, [
    visibleColumns,
    editMode,
    colRenames,
    cellDrafts,
    isManager,
    isCycleOpen,
    currentUserId,
    cycleNumber,
  ]);

  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data: rows,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  const startIdx = safeDatePageOrZero(safeColPage) * colsPerPage + 1;
  const endIdx = Math.min((safeColPage + 1) * colsPerPage, columnsList.length);
  const canToggleEdit = isManager && isCycleOpen && cashColumnsOnly.length > 0;

  return (
    <>
      <Card className="overflow-hidden">
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
          <CardTitle>Cycle #{cycleNumber} · Member Deposits</CardTitle>

          <div className="flex flex-wrap items-center gap-2">
            {!isMobile && columnsList.length > colsPerPage && (
              <div className="flex items-center gap-1.5 mr-2">
                <span className="text-xs font-mono text-muted">
                  Columns {startIdx}–{endIdx} of {columnsList.length}
                </span>
                <ActionTooltip label="Previous columns">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 w-8 p-0"
                    disabled={safeColPage === 0}
                    aria-label="Previous deposit columns"
                    onClick={() => setColPage((p) => Math.max(0, p - 1))}
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                </ActionTooltip>
                <ActionTooltip label="Next columns">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 w-8 p-0"
                    disabled={safeColPage >= totalColPages - 1}
                    aria-label="Next deposit columns"
                    onClick={() => setColPage((p) => Math.min(totalColPages - 1, p + 1))}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </ActionTooltip>
              </div>
            )}

            {isManager && isCycleOpen && !editMode && (
              <ActionTooltip label="Add deposit column">
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label="Add deposit column"
                  onClick={openAddModal}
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
                      aria-label="Save deposit changes"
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
                <ActionTooltip label="Edit deposits & column names">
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

        {columnsList.length === 0 ? (
          <p className="pl-6 sm:pl-8 pr-4 sm:pr-6 pb-6 text-sm text-muted">
            No deposits recorded for this cycle yet.{" "}
            {isManager && isCycleOpen && "Click + above to add Cash 1."}
          </p>
        ) : isMobile ? (
          <div>
            <div className="pl-6 pr-4 pb-3 flex items-center gap-2">
              <Select value={activeMobileCol} onValueChange={setMobileSelectedCol}>
                <SelectTrigger aria-label="Select deposit column" className="w-full h-10 bg-white/70 text-sm">
                  <SelectValue placeholder="Select deposit" />
                </SelectTrigger>
                <SelectContent>
                  {columnsList.map((col) => (
                    <SelectItem key={col} value={col}>
                      {col === OPENING_COL_KEY ? `Opening (Cycle #${cycleNumber - 1})` : col}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {isManager && isCycleOpen && editMode && activeMobileCol && activeMobileCol !== OPENING_COL_KEY && (
                <ActionTooltip label={`Delete ${activeMobileCol}`}>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label={`Delete ${activeMobileCol}`}
                    onClick={() => setDeleteTarget(activeMobileCol)}
                    className="shrink-0 text-brick border-brick/40 hover:bg-brick-soft/30"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </ActionTooltip>
              )}
            </div>

            {isManager && isCycleOpen && editMode && activeMobileCol && activeMobileCol !== OPENING_COL_KEY && (
              <div className="pl-6 pr-4 pb-3">
                <label className="block text-[10px] uppercase tracking-wider text-muted mb-1">
                  Rename column
                </label>
                <input
                  type="text"
                  aria-label={`Rename ${activeMobileCol}`}
                  value={colRenames[activeMobileCol] ?? activeMobileCol}
                  onChange={(e) =>
                    setColRenames((prev) => ({ ...prev, [activeMobileCol]: e.target.value }))
                  }
                  className="w-full h-9 rounded border border-teal bg-white px-3 text-sm text-ink focus:outline-hidden"
                />
              </div>
            )}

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
                      className="pl-3 pr-5 py-2.5 text-right font-medium text-xs uppercase tracking-wider"
                    >
                      {activeMobileCol === OPENING_COL_KEY ? "Opening" : activeMobileCol}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => {
                    const isOpening = activeMobileCol === OPENING_COL_KEY;
                    const key = `${activeMobileCol}::${row.userId}`;
                    const amt = isOpening
                      ? row.openingBalance
                      : (row.cellsByColumn[activeMobileCol]?.amount ?? 0);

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
                            Total: {money(row.total)}
                          </span>
                        </td>
                        <td className="pl-3 pr-5 py-3 text-right">
                          {editMode && isManager && isCycleOpen && !isOpening ? (
                            <input
                              type="number"
                              min="0"
                              step="1"
                              aria-label={`${row.name} deposit for ${activeMobileCol}`}
                              value={cellDrafts[key] ?? String(amt)}
                              onChange={(e) =>
                                setCellDrafts((prev) => ({ ...prev, [key]: e.target.value }))
                              }
                              className="w-24 rounded border border-teal bg-white px-2 py-1 text-right font-mono text-sm text-ink focus:outline-hidden"
                            />
                          ) : (
                            <span
                              className={`font-mono tabular-nums ${
                                amt > 0 ? "text-ink" : "text-muted"
                              }`}
                            >
                              {money(amt)}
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
                      Column Total
                    </td>
                    <td className="bg-paper-warm pl-3 pr-5 py-3 text-right font-mono font-semibold text-teal-deep tabular-nums">
                      {money(
                        activeMobileCol === OPENING_COL_KEY
                          ? openingTotal
                          : (columnTotals[activeMobileCol] ?? 0)
                      )}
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
                    Column Total
                  </td>
                  {visibleColumns.map((col) =>
                    col === OPENING_COL_KEY ? (
                      <td
                        key="total_opening"
                        className="px-3 py-3 text-right font-mono font-semibold text-muted whitespace-nowrap"
                      >
                        {money(openingTotal)}
                      </td>
                    ) : (
                      <td
                        key={`total_${col}`}
                        className="px-3 py-3 text-right font-mono font-semibold text-ink whitespace-nowrap"
                      >
                        {money(columnTotals[col] ?? 0)}
                      </td>
                    )
                  )}
                  <td className="sm:sticky sm:right-0 sm:z-10 bg-paper-warm pl-3 pr-5 sm:pr-6 py-3 text-right font-mono font-semibold text-teal-deep whitespace-nowrap">
                    {money(grandTotal)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </Card>

      {/* Add Column Modal */}
      <AlertDialog open={addOpen} onOpenChange={setAddOpen}>
        <AlertDialogContent>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const clean = newColumnName.trim();
              if (!clean) return;
              setAdding(true);
              try {
                await onAddColumn(clean);
              } catch {
                // Parent handles actionError / demo read-only notification
              } finally {
                setAddOpen(false);
                setAdding(false);
              }
            }}
          >
            <AlertDialogHeader>
              <AlertDialogTitle>Add deposit column</AlertDialogTitle>
              <AlertDialogDescription>
                Enter a column name (e.g. Cash {columnsList.length + 1}). You can then enter each
                member&apos;s deposit using Edit Mode.
              </AlertDialogDescription>
            </AlertDialogHeader>

            <div className="mt-4">
              <label
                htmlFor="new-deposit-col-name"
                className="block text-xs uppercase tracking-widest text-muted mb-1.5"
              >
                Column name
              </label>
              <input
                id="new-deposit-col-name"
                required
                value={newColumnName}
                onChange={(e) => setNewColumnName(e.target.value)}
                placeholder={`Cash ${columnsList.length + 1}`}
                className="w-full h-10 rounded-card border border-paper-line bg-white/70 px-3 text-sm text-ink focus:border-teal outline-hidden"
              />
            </div>

            <AlertDialogFooter>
              <AlertDialogCancel type="button" disabled={adding}>
                Cancel
              </AlertDialogCancel>
              <Button type="submit" disabled={adding || !newColumnName.trim()}>
                {adding ? "Adding…" : "Add column"}
              </Button>
            </AlertDialogFooter>
          </form>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete Column Confirmation */}
      <AlertDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete column &ldquo;{deleteTarget}&rdquo;?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove all member deposits recorded under{" "}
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
                await onDeleteColumn(target);
              }}
            >
              Delete column
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function safeDatePageOrZero(n: number) {
  return Number.isFinite(n) && n >= 0 ? n : 0;
}
