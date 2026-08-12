import { CurrentUserProvider } from "@/components/CurrentUserContext";
import Sidebar from "@/components/Sidebar";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <CurrentUserProvider>
      <div className="min-h-screen flex bg-paper">
        <Sidebar />
        <div className="flex-1 min-w-0">
          <main className="px-8 py-8 max-w-5xl mx-auto">{children}</main>
        </div>
      </div>
    </CurrentUserProvider>
  );
}
