export default function StatCard({
  label,
  value,
  hint,
  tone = "default",
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: "default" | "positive" | "negative";
}) {
  const valueColor =
    tone === "positive" ? "text-teal-deep" : tone === "negative" ? "text-brick" : "text-ink";

  return (
    <div className="ledger-card px-5 py-4">
      <p className="text-xs uppercase tracking-widest text-muted mb-2">{label}</p>
      <p className={`font-mono text-2xl font-medium ${valueColor}`}>{value}</p>
      {hint && <p className="text-xs text-muted mt-1.5">{hint}</p>}
    </div>
  );
}
