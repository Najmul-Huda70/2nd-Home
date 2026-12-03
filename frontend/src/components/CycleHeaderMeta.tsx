interface CycleHeaderMetaProps {
  cycleNumber: number;
  managerName?: string;
  startDate: string | Date;
  endDate?: string | Date | null;
  isClosed?: boolean;
}

export default function CycleHeaderMeta({
  cycleNumber,
  managerName,
  startDate,
  endDate,
  isClosed = false,
}: CycleHeaderMetaProps) {
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-mono text-muted mt-1.5">
      <span
        className={`inline-flex items-center rounded px-2 py-0.5 font-medium ${
          isClosed ? "bg-turmeric-soft text-turmeric-deep" : "bg-teal/10 text-teal-deep"
        }`}
      >
        {isClosed ? "Closed" : "Active Cycle"} · #{cycleNumber}
      </span>
      {managerName && (
        <>
          <span>Manager: {managerName}</span>
          <span aria-hidden="true">·</span>
        </>
      )}
      <span>
        {new Date(startDate).toLocaleDateString()} –{" "}
        {endDate ? new Date(endDate).toLocaleDateString() : "Present"}
      </span>
    </div>
  );
}
