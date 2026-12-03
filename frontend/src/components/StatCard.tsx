import { memo } from "react";
import { Card } from "@/components/ui/card";

interface StatCardProps {
  label: string;
  value: string;
  hint?: string;
  tone?: "default" | "positive" | "negative";
}

function StatCard({ label, value, hint, tone = "default" }: StatCardProps) {
  const valueColor =
    tone === "positive" ? "text-teal-deep" : tone === "negative" ? "text-brick" : "text-ink";

  return (
    <Card className="pl-5 pr-3 sm:pl-7 sm:pr-5 py-3 sm:py-4 min-h-[88px] sm:min-h-[104px] min-w-0">
      <p className="text-[10px] sm:text-xs uppercase tracking-wider sm:tracking-widest text-muted mb-1.5 sm:mb-2 truncate">
        {label}
      </p>
      <p
        className={`font-mono text-base sm:text-2xl font-semibold sm:font-medium tabular-nums truncate ${valueColor}`}
      >
        {value}
      </p>
      {hint && <p className="text-[11px] sm:text-xs text-muted mt-1 sm:mt-1.5 truncate">{hint}</p>}
    </Card>
  );
}

export default memo(StatCard);
