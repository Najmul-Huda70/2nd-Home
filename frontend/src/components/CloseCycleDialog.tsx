"use client";

import { useState } from "react";
import { Lock } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { ActionTooltip } from "@/components/ui/tooltip";

interface CloseCycleDialogProps {
  cycleNumber: number;
  closing: boolean;
  onConfirm: (label?: string) => Promise<void>;
}

export default function CloseCycleDialog({
  cycleNumber,
  closing,
  onConfirm,
}: CloseCycleDialogProps) {
  const [open, setOpen] = useState(false);
  const [nextLabel, setNextLabel] = useState("");

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <ActionTooltip label="Close cycle & start next">
        <AlertDialogTrigger asChild>
          <Button size="icon" aria-label="Close cycle and start next" disabled={closing}>
            <Lock className="h-4 w-4" />
          </Button>
        </AlertDialogTrigger>
      </ActionTooltip>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            Close Cycle #{cycleNumber} &amp; start next?
          </AlertDialogTitle>
          <AlertDialogDescription>
            This will lock <strong>Cycle #{cycleNumber}</strong> so meals, expenses, and deposits
            can no longer be edited. Every member&apos;s closing balance will automatically carry
            forward as the opening balance of <strong>Cycle #{cycleNumber + 1}</strong>.
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="mt-4">
          <label
            htmlFor="next-cycle-label"
            className="block text-xs uppercase tracking-widest text-muted mb-1.5"
          >
            Next cycle label (optional)
          </label>
          <input
            id="next-cycle-label"
            value={nextLabel}
            onChange={(e) => setNextLabel(e.target.value)}
            placeholder={`e.g. Cycle #${cycleNumber + 1} · Winter`}
            className="w-full rounded-card border border-paper-line bg-white/70 px-3 py-2 text-sm text-ink placeholder:text-muted focus:border-teal outline-hidden"
          />
        </div>

        <AlertDialogFooter>
          <AlertDialogCancel disabled={closing}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            disabled={closing}
            onClick={async (e) => {
              e.preventDefault();
              await onConfirm(nextLabel.trim() || undefined);
              setNextLabel("");
              setOpen(false);
            }}
          >
            {closing ? "Closing…" : "Confirm & start next"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
