import { CurrentUserProvider } from "@/components/CurrentUserContext";
import DemoReadOnlyNotice from "@/components/DemoReadOnlyNotice";
import QueryProvider from "@/components/QueryProvider";
import Sidebar from "@/components/Sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <QueryProvider>
      <CurrentUserProvider>
        <TooltipProvider delayDuration={150}>
          <div className="h-dvh overflow-hidden flex flex-col bg-paper md:block md:min-h-screen md:h-auto md:overflow-visible print:h-auto print:overflow-visible">
            <a
              href="#main-content"
              className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-card focus:bg-ink focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-paper focus:shadow-lg"
            >
              Skip to main content
            </a>
            <Sidebar />
            <DemoReadOnlyNotice />
            <div className="flex-1 overflow-y-auto md:overflow-visible md:pl-60 print:pl-0 print:overflow-visible">
              <main id="main-content" tabIndex={-1} className="px-4 sm:px-8 py-6 sm:py-8 max-w-5xl mx-auto focus:outline-none">
                {children}
              </main>
            </div>
          </div>
        </TooltipProvider>
      </CurrentUserProvider>
    </QueryProvider>
  );
}
