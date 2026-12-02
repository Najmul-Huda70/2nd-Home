"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCurrentUser } from "./CurrentUserContext";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Overview", managerOnly: false },
  { href: "/dashboard/meals", label: "Meals", managerOnly: false },
  { href: "/dashboard/expenses", label: "Expenses", managerOnly: false },
  { href: "/dashboard/deposits", label: "Deposits", managerOnly: false },
  { href: "/dashboard/members", label: "Members", managerOnly: true },
  { href: "/dashboard/billing", label: "Billing", managerOnly: true },
];

export default function Sidebar() {
  const pathname = usePathname();
  const { user, logout } = useCurrentUser();

  return (
    <aside className="w-60 shrink-0 bg-ink text-paper min-h-screen flex flex-col">
      <div className="px-6 py-7">
        <span className="font-display text-2xl">2nd Home</span>
        <p className="text-xs text-paper/60 mt-1 tracking-wide truncate">
          {user?.mess?.name || "Mess ledger"}
        </p>
      </div>

      <nav className="flex-1 px-3 space-y-0.5">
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

      <div className="px-6 py-5 border-t border-white/10">
        {user && (
          <div className="mb-3">
            <p className="text-sm font-medium">{user.name}</p>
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
  );
}
