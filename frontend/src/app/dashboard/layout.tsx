import { CurrentUserProvider } from "@/components/CurrentUserContext";
import QueryProvider from "@/components/QueryProvider";
import Sidebar from "@/components/Sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <QueryProvider>
      <CurrentUserProvider>
        <TooltipProvider delayDuration={150}>
          <div className="h-dvh overflow-hidden flex flex-col bg-paper md:block md:min-h-screen md:h-auto md:overflow-visible print:h-auto print:overflow-visible">
            <Sidebar />
            <div className="flex-1 overflow-y-auto md:overflow-visible md:pl-60 print:pl-0 print:overflow-visible">
              <main className="px-4 sm:px-8 py-6 sm:py-8 max-w-5xl mx-auto">{children}</main>
            </div>
          </div>
        </TooltipProvider>
      </CurrentUserProvider>
    </QueryProvider>
  );
}
