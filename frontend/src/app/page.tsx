import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import DemoButtons from "@/components/DemoButtons";

const FEATURES = [
  {
    title: "Multi-mess workspaces",
    desc: "Create a mess in seconds and invite roommates with a single invite code. Every mess ledger stays strictly isolated.",
  },
  {
    title: "Automatic meal-rate math",
    desc: "Bazaar expenses feed the meal rate while rent, utility, and chef salary split evenly across approved members.",
  },
  {
    title: "Member self-meal toggle",
    desc: "Members can update their own meals for today and upcoming days so the Manager spends less time chasing counts.",
  },
  {
    title: "Month lock & carry-forward",
    desc: "Lock closed months to prevent edits and automatically carry closing balances forward into next month's ledger.",
  },
  {
    title: "Print / PDF statements",
    desc: "Print or save clean black-and-white monthly settlement statements as PDF for transparent end-of-month settlement.",
  },
  {
    title: "Manager role handover",
    desc: "Rotating responsibility next month? Hand over the Manager role to any approved member in one click.",
  },
];

export default async function LandingPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get("2nd_home_token")?.value;
  if (token) {
    redirect("/dashboard");
  }

  return (
    <div className="min-h-screen bg-paper text-ink">
      <header className="max-w-5xl mx-auto px-4 sm:px-6 py-4 sm:py-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-baseline gap-2 min-w-0">
          <span className="font-display text-xl sm:text-2xl text-ink whitespace-nowrap">
            2nd Home
          </span>
          <span className="hidden sm:inline text-xs uppercase tracking-widest text-muted whitespace-nowrap">
            Mess Ledger
          </span>
        </div>
        <nav aria-label="Authentication" className="flex items-center gap-2 sm:gap-3 shrink-0">
          <Link
            href="/login"
            className="text-xs sm:text-sm font-medium text-ink hover:text-teal-deep transition-colors px-2.5 sm:px-3 py-2 whitespace-nowrap"
          >
            Sign in
          </Link>
          <Link
            href="/register"
            className="rounded-card bg-ink text-paper text-xs sm:text-sm font-medium px-3 sm:px-4 py-2 hover:bg-ink-soft transition-colors whitespace-nowrap"
          >
            Start free
          </Link>
        </nav>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 pt-4 sm:pt-6 md:pt-0 pb-16 sm:pb-20">
        <div className="md:min-h-[calc(100dvh-5.5rem)] md:flex md:items-center md:py-6 mb-10 sm:mb-12 md:mb-4">
          <section className="ledger-card w-full p-5 sm:p-10 md:p-12">
          <p className="text-[11px] sm:text-xs uppercase tracking-widest text-muted mb-2.5 sm:mb-3">
            Built for bachelor messes &amp; student hostels
          </p>
          <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl text-ink leading-tight max-w-2xl mb-4 sm:mb-5">
            Replace the messy paper notebook with a shared digital ledger.
          </h1>
          <p className="text-sm sm:text-lg text-ink-soft max-w-2xl mb-6 sm:mb-8">
            Track daily meals, bazaar expenses, shared house rent, and member deposits in one
            place—with instant meal-rate calculation and zero end-of-month arguments.
          </p>

          <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3 mb-8">
            <Link
              href="/register"
              className="rounded-card bg-ink text-paper px-6 py-3 text-sm font-medium text-center hover:bg-ink-soft transition-colors"
            >
              Create your mess free
            </Link>
            <Link
              href="/login"
              className="rounded-card border border-paper-line bg-white/70 px-6 py-3 text-sm font-medium text-ink text-center hover:border-teal transition-colors"
            >
              Log in to existing mess
            </Link>
          </div>

            <div className="max-w-sm">
              <DemoButtons />
            </div>
          </section>
        </div>

        <section className="mb-14">
          <p className="text-xs uppercase tracking-widest text-muted mb-2">Features</p>
          <h2 className="font-display text-3xl text-ink mb-6">
            Everything a mess manager needs
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {FEATURES.map((f) => (
              <div key={f.title} className="ledger-card p-6">
                <h3 className="font-display text-lg text-ink mb-2">{f.title}</h3>
                <p className="text-sm text-ink-soft leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </section>

        <section>
          <p className="text-xs uppercase tracking-widest text-muted mb-2">Pricing</p>
          <h2 className="font-display text-3xl text-ink mb-6">Simple, transparent plans</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="ledger-card p-7 flex flex-col justify-between">
              <div>
                <p className="text-xs uppercase tracking-widest text-muted mb-1">Starter</p>
                <h3 className="font-display text-2xl text-ink mb-2">Free</h3>
                <p className="font-mono text-3xl font-semibold text-ink mb-4">
                  ৳0 <span className="text-sm font-normal text-muted">/ month</span>
                </p>
                <ul className="space-y-2 text-sm text-ink-soft mb-6">
                  <li>• Up to 8 approved members</li>
                  <li>• Meal rate &amp; shared expense ledger</li>
                  <li>• Member self-meal toggle</li>
                  <li>• Print / PDF monthly statements</li>
                </ul>
              </div>
              <Link
                href="/register"
                className="block text-center rounded-card border border-paper-line bg-white/70 py-2.5 text-sm font-medium text-ink hover:border-teal transition-colors"
              >
                Start for free
              </Link>
            </div>

            <div className="ledger-card p-7 border-turmeric-deep/40 flex flex-col justify-between">
              <div>
                <p className="text-xs uppercase tracking-widest text-turmeric-deep mb-1">
                  Growing messes
                </p>
                <h3 className="font-display text-2xl text-ink mb-2">Pro</h3>
                <p className="font-mono text-3xl font-semibold text-ink mb-4">
                  ৳100 <span className="text-sm font-normal text-muted">/ 3 months</span>
                </p>
                <ul className="space-y-2 text-sm text-ink-soft mb-6">
                  <li>• Unlimited approved members</li>
                  <li>• 3m ৳100 · 6m ৳200 · 1y ৳300 · 2y ৳500</li>
                  <li>• Easy bKash &amp; Nagad payment</li>
                  <li>• Priority support</li>
                </ul>
              </div>
              <Link
                href="/register"
                className="block text-center rounded-card bg-ink text-paper py-2.5 text-sm font-medium hover:bg-ink-soft transition-colors"
              >
                Create mess &amp; upgrade anytime
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-paper-line py-6 text-xs text-muted">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center sm:justify-between gap-2 text-center sm:text-left">
          <p>
            &copy; {new Date().getFullYear()} 2nd Home &middot; All rights reserved
          </p>
          <p>
            Developed by{" "}
            <a
              href="https://najmul.me"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-teal-deep hover:text-teal transition-colors hover:underline underline-offset-2"
            >
              Najmul
            </a>
          </p>
        </div>
      </footer>
    </div>
  );
}
