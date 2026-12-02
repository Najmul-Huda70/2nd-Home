import { CurrentUserProvider } from "@/components/CurrentUserContext";
import Sidebar from "@/components/Sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <CurrentUserProvider>
      <TooltipProvider delayDuration={150}>
        <div className="min-h-screen bg-paper">
          <Sidebar />
          <div className="md:pl-60 pt-14 md:pt-0 print:pl-0 print:pt-0">
            <main className="px-6 sm:px-8 py-8 max-w-5xl mx-auto">{children}</main>
          </div>
        </div>
      </TooltipProvider>
    </CurrentUserProvider>
  );
}
