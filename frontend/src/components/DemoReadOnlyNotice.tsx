"use client";

import { useEffect, useState } from "react";
import { AlertCircle, X } from "lucide-react";
import { DEMO_READONLY_EVENT, DEMO_READONLY_MESSAGE } from "@/lib/api";

export default function DemoReadOnlyNotice() {
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;

    function handleNotice(event: Event) {
      const detail = (event as CustomEvent<string>).detail;
      setMessage(detail || DEMO_READONLY_MESSAGE);
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => setMessage(null), 4500);
    }

    window.addEventListener(DEMO_READONLY_EVENT, handleNotice);
    return () => {
      window.removeEventListener(DEMO_READONLY_EVENT, handleNotice);
      if (timer) clearTimeout(timer);
    };
  }, []);

  if (!message) return null;

  return (
    <div
      role="alert"
      aria-live="assertive"
      className="fixed top-4 right-4 left-4 sm:left-auto z-[100] sm:max-w-md rounded-card border border-brick/40 bg-paper shadow-lg px-4 py-3 flex items-start gap-3 text-ink print:hidden"
    >
      <AlertCircle className="h-5 w-5 text-brick shrink-0 mt-0.5" aria-hidden="true" />
      <p className="text-sm font-medium flex-1">{message}</p>
      <button
        type="button"
        onClick={() => setMessage(null)}
        aria-label="Dismiss notification"
        className="rounded-card p-1 text-muted hover:text-ink hover:bg-paper-warm transition-colors shrink-0"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}
