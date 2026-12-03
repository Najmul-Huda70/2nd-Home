"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu, X } from "lucide-react";
import { useCurrentUser } from "./CurrentUserContext";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Overview", managerOnly: false },
  { href: "/dashboard/meals", label: "Meals", managerOnly: false },
  { href: "/dashboard/expenses", label: "Expenses", managerOnly: false },
  { href: "/dashboard/deposits", label: "Deposits", managerOnly: false },
  { href: "/dashboard/history", label: "Past Cycles", managerOnly: false },
  { href: "/dashboard/members", label: "Members", managerOnly: true },
  { href: "/dashboard/billing", label: "Billing", managerOnly: true },
];

export default function Sidebar() {
  const pathname = usePathname();
  const { user, logout } = useCurrentUser();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <>
      {/* Mobile top bar */}
      <div className="md:hidden shrink-0 z-30 bg-ink text-paper px-4 py-3 flex items-center justify-between border-b border-white/10 print:hidden">
        <div>
          <span className="font-display text-lg">2nd Home</span>
          <span className="ml-2 text-xs text-paper/60 truncate">
            {user?.mess?.name || "Mess ledger"}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen((o) => !o)}
          aria-expanded={mobileOpen}
          aria-controls="dashboard-sidebar"
          aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
          className="inline-flex items-center justify-center rounded-card border border-white/15 p-2 text-paper hover:bg-white/10"
        >
          {mobileOpen ? (
            <X className="h-5 w-5" aria-hidden="true" />
          ) : (
            <Menu className="h-5 w-5" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          aria-hidden="true"
          onClick={() => setMobileOpen(false)}
          className="md:hidden fixed inset-0 z-30 bg-black/40 print:hidden"
        />
      )}

      {/* Fixed sidebar (right drawer on mobile, left sidebar on desktop) */}
      <aside
        id="dashboard-sidebar"
        aria-label="Sidebar navigation"
        className={`fixed inset-y-0 right-0 md:right-auto md:left-0 z-40 w-60 bg-ink text-paper flex flex-col border-l md:border-l-0 md:border-r border-white/10 transition-transform duration-200 print:hidden ${
          mobileOpen ? "translate-x-0" : "translate-x-full md:translate-x-0"
        }`}
      >
        <div className="px-6 py-7 shrink-0 flex items-start justify-between gap-2">
          <div className="min-w-0">
            <span className="font-display text-2xl">2nd Home</span>
            <p className="text-xs text-paper/60 mt-1 tracking-wide truncate">
              {user?.mess?.name || "Mess ledger"}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation menu"
            className="md:hidden rounded-card p-1 text-paper/70 hover:bg-white/10 hover:text-paper"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <nav aria-label="Primary navigation" className="flex-1 overflow-y-auto sidebar-scroll px-3 space-y-0.5">
          {NAV_ITEMS.filter((item) => !item.managerOnly || user?.role === "MANAGER").map(
            (item) => {
              const active =
                item.href === "/dashboard"
                  ? pathname === "/dashboard"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  onClick={() => setMobileOpen(false)}
                  className={`block rounded-card px-3.5 py-2.5 text-sm font-medium transition-colors ${
                    active
                      ? "bg-paper text-ink"
                      : "text-paper/75 hover:bg-white/10 hover:text-paper"
                  }`}
                >
                  {item.label}
                </Link>
              );
            }
          )}
          {user?.isSuperAdmin && (
            <Link
              href="/dashboard/admin"
              aria-current={pathname.startsWith("/dashboard/admin") ? "page" : undefined}
              onClick={() => setMobileOpen(false)}
              className={`block rounded-card px-3.5 py-2.5 text-sm font-medium transition-colors ${
                pathname.startsWith("/dashboard/admin")
                  ? "bg-paper text-ink"
                  : "text-turmeric hover:bg-white/10"
              }`}
            >
              Platform Admin
            </Link>
          )}
        </nav>

        <div className="px-6 py-5 border-t border-white/10 shrink-0">
          {user && (
            <div className="mb-3">
              <p className="text-sm font-medium truncate">{user.name}</p>
              <p className="text-xs text-paper/50 capitalize">{user.role.toLowerCase()}</p>
            </div>
          )}
          <button
            onClick={logout}
            className="text-xs text-paper/60 hover:text-turmeric transition-colors"
          >
            Sign out
          </button>
        </div>
      </aside>
    </>
  );
}
