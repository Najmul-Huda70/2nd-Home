export default function AuthShell({
  eyebrow,
  title,
  subtitle,
  children,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <main className="min-h-screen bg-paper flex items-center justify-center px-4 py-8 sm:py-12">
      <div className="w-full max-w-md">
        <div className="text-center mb-6 sm:mb-8">
          <div className="inline-flex items-center gap-2 mb-2.5 sm:mb-3">
            <span className="w-2 h-2 rounded-full bg-turmeric" />
            <span className="text-xs uppercase tracking-[0.2em] text-muted">{eyebrow}</span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl text-ink">{title}</h1>
          <p className="text-muted mt-2 text-sm">{subtitle}</p>
        </div>

        <div className="ledger-card p-5 sm:p-8">{children}</div>

        <p className="text-center text-xs text-muted mt-6">
          2nd Home — mess accounts, kept the honest way.
        </p>
      </div>
    </main>
  );
}
