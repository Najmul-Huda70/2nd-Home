"use client";

import { memo, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { CycleTrendPoint } from "@/lib/types";

function money(n: number) {
  return `৳${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

interface ChartDatum extends CycleTrendPoint {
  name: string;
}

function CustomTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload: ChartDatum }>;
}) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;

  return (
    <div className="rounded-card border border-paper-line bg-paper px-3.5 py-2.5 shadow-md text-xs space-y-1.5 min-w-[180px]">
      <div className="flex items-center justify-between gap-3 border-b border-paper-line pb-1">
        <span className="font-semibold text-ink">Cycle #{d.cycleNumber}</span>
        <span
          className={`text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded font-medium ${
            d.status === "OPEN"
              ? "bg-teal/10 text-teal-deep"
              : "bg-turmeric-soft text-turmeric-deep"
          }`}
        >
          {d.status === "OPEN" ? "Active" : "Closed"}
        </span>
      </div>
      <div className="flex justify-between gap-4">
        <span className="text-muted">Meal Rate</span>
        <span className="font-mono font-semibold text-teal-deep tabular-nums">
          {money(d.mealRate)}
        </span>
      </div>
      <div className="flex justify-between gap-4">
        <span className="text-muted">Total Days</span>
        <span className="font-mono text-ink tabular-nums">
          {d.totalDays} {d.totalDays === 1 ? "day" : "days"}
        </span>
      </div>
      <div className="flex justify-between gap-4">
        <span className="text-muted">Total Cost</span>
        <span className="font-mono text-ink tabular-nums">{money(d.totalCost)}</span>
      </div>
      <div className="flex justify-between gap-4">
        <span className="text-muted">Total Meals</span>
        <span className="font-mono text-ink tabular-nums">{d.totalMeals}</span>
      </div>
    </div>
  );
}

function CycleMealRateChart() {
  const { data: trend = [], isLoading } = useQuery({
    queryKey: ["summary", "trend"],
    queryFn: () => api.get<CycleTrendPoint[]>("/summary/trend"),
  });

  const chartData = useMemo<ChartDatum[]>(
    () => trend.map((item) => ({ ...item, name: `Cycle #${item.cycleNumber}` })),
    [trend]
  );

  return (
    <section aria-labelledby="meal-rate-trend-heading" className="mt-6 print:hidden">
      <Card>
        <CardHeader className="px-5 sm:px-6 flex flex-row flex-wrap items-center justify-between gap-2">
          <CardTitle id="meal-rate-trend-heading">Cycle-wise meal rate</CardTitle>
          <span className="text-xs font-mono text-muted">৳ / meal</span>
        </CardHeader>
        <CardContent className="px-2 sm:px-6 pb-6">
          {isLoading ? (
            <div className="h-60 w-full rounded bg-paper-line/30 animate-pulse" />
          ) : chartData.length === 0 ? (
            <p className="px-3 text-sm text-muted">No cycle data available yet.</p>
          ) : (
            <div
              className="h-64 w-full"
              role="img"
              aria-label="Cycle-wise meal rate trend chart"
            >
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 10, right: 14, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="mealRateFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0f5c54" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#0f5c54" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e4dcc7" vertical={false} />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 11, fill: "#7a7259" }}
                    axisLine={{ stroke: "#dcd2b4" }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: "#7a7259" }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `৳${v}`}
                    width={52}
                  />
                  <Tooltip content={<CustomTooltip />} />
                  <Area
                    type="monotone"
                    dataKey="mealRate"
                    stroke="#0f5c54"
                    strokeWidth={2.5}
                    fill="url(#mealRateFill)"
                    activeDot={{ r: 5, fill: "#0f5c54", stroke: "#f9f6ee", strokeWidth: 2 }}
                    dot={{ r: 3.5, fill: "#0f5c54", strokeWidth: 0 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>
    </section>
  );
}

export default memo(CycleMealRateChart);
