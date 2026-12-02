"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { MessCycle } from "@/lib/types";

function shortDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, {
    day: "2-digit",
    month: "short",
  });
}

export function formatCycleLabel(c: MessCycle) {
  const start = shortDate(c.startDate);
  const end = c.endDate ? shortDate(c.endDate) : "Present";
  const state = c.status === "OPEN" ? "Active" : "Closed";
  return `Cycle #${c.cycleNumber} · ${c.manager.name} (${start} – ${end}) [${state}]`;
}

export default function CycleSelect({
  cycles,
  value,
  onChange,
  className,
}: {
  cycles: MessCycle[];
  value: string;
  onChange: (cycleId: string) => void;
  className?: string;
}) {
  if (cycles.length === 0) return null;

  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger
        aria-label="Select accounting cycle"
        className={className ?? "max-w-xs sm:max-w-sm"}
      >
        <SelectValue placeholder="Select cycle" />
      </SelectTrigger>
      <SelectContent>
        {cycles.map((c) => (
          <SelectItem key={c.id} value={c.id}>
            {formatCycleLabel(c)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
