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
    <Card className="pl-7 pr-5 py-4 min-h-[104px]">
      <p className="text-xs uppercase tracking-widest text-muted mb-2">{label}</p>
      <p className={`font-mono text-2xl font-medium ${valueColor}`}>{value}</p>
      {hint && <p className="text-xs text-muted mt-1.5">{hint}</p>}
    </Card>
  );
}

export default memo(StatCard);
