"use client";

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
}: {
  cycles: MessCycle[];
  value: string;
  onChange: (cycleId: string) => void;
}) {
  if (cycles.length === 0) return null;

  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="rounded-card border border-paper-line bg-white/70 px-3 py-2 text-sm text-ink font-mono max-w-xs sm:max-w-sm"
    >
      {cycles.map((c) => (
        <option key={c.id} value={c.id}>
          {formatCycleLabel(c)}
        </option>
      ))}
    </select>
  );
}
