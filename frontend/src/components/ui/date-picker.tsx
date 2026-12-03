"use client";

import { useMemo, useState } from "react";
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return new Date();
  return new Date(y, m - 1, d);
}

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function formatDisplayDate(iso: string): string {
  if (!iso) return "Pick a date";
  const d = parseIsoDate(iso);
  return d.toLocaleDateString(undefined, {
    month: "short",
    day: "2-digit",
    year: "numeric",
  });
}

interface DatePickerProps {
  value: string; // YYYY-MM-DD
  onChange: (value: string) => void;
  ariaLabel?: string;
  className?: string;
}

export function DatePicker({
  value,
  onChange,
  ariaLabel = "Select date",
  className = "",
}: DatePickerProps) {
  const selected = useMemo(() => parseIsoDate(value), [value]);
  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState(() => selected.getFullYear());
  const [viewMonth, setViewMonth] = useState(() => selected.getMonth());

  const todayIso = useMemo(() => toIsoDate(new Date()), []);

  function handleOpenChange(nextOpen: boolean) {
    if (nextOpen) {
      const current = parseIsoDate(value);
      setViewYear(current.getFullYear());
      setViewMonth(current.getMonth());
    }
    setOpen(nextOpen);
  }

  function prevMonth() {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  }

  function nextMonth() {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  const calendarCells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: Array<{ day: number; iso: string } | null> = [];

    for (let i = 0; i < firstDay; i++) cells.push(null);
    for (let day = 1; day <= daysInMonth; day++) {
      const iso = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-${String(day).padStart(
        2,
        "0"
      )}`;
      cells.push({ day, iso });
    }
    return cells;
  }, [viewYear, viewMonth]);

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={ariaLabel}
          className={`w-full h-9.5 rounded-card border border-paper-line bg-white/70 px-3 text-sm font-mono text-ink flex items-center justify-between gap-2 hover:border-teal/60 focus:outline-hidden focus:border-teal transition-colors cursor-pointer ${className}`}
        >
          <span className="truncate">{formatDisplayDate(value)}</span>
          <CalendarIcon className="h-4 w-4 text-muted shrink-0" />
        </button>
      </PopoverTrigger>

      <PopoverContent
        align="center"
        collisionPadding={12}
        className="w-[min(calc(100vw-2rem),18rem)] p-3.5"
      >
        <div className="flex items-center justify-between mb-3">
          <button
            type="button"
            onClick={prevMonth}
            aria-label="Previous month"
            className="h-7 w-7 rounded flex items-center justify-center text-muted hover:text-ink hover:bg-paper-warm transition-colors cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="text-sm font-semibold text-ink">
            {MONTHS[viewMonth]} {viewYear}
          </span>
          <button
            type="button"
            onClick={nextMonth}
            aria-label="Next month"
            className="h-7 w-7 rounded flex items-center justify-center text-muted hover:text-ink hover:bg-paper-warm transition-colors cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center mb-1.5">
          {WEEKDAYS.map((wd) => (
            <span key={wd} className="text-[10px] uppercase tracking-wider text-muted py-1">
              {wd}
            </span>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1 text-center">
          {calendarCells.map((cell, idx) => {
            if (!cell) return <span key={`empty-${idx}`} />;
            const isSelected = cell.iso === value;
            const isToday = cell.iso === todayIso;
            return (
              <button
                key={cell.iso}
                type="button"
                onClick={() => {
                  onChange(cell.iso);
                  setOpen(false);
                }}
                className={`h-8 w-full rounded text-xs font-mono transition-colors cursor-pointer ${
                  isSelected
                    ? "bg-teal-deep text-paper font-semibold shadow-xs"
                    : isToday
                      ? "border border-teal/50 text-teal-deep font-semibold hover:bg-teal/10"
                      : "text-ink hover:bg-paper-warm"
                }`}
              >
                {cell.day}
              </button>
            );
          })}
        </div>

        <div className="mt-3 pt-2.5 border-t border-paper-line flex items-center justify-between text-xs">
          <button
            type="button"
            onClick={() => {
              onChange(todayIso);
              setOpen(false);
            }}
            className="text-teal-deep font-medium hover:underline cursor-pointer"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="text-muted hover:text-ink cursor-pointer"
          >
            Close
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
