"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from "recharts";
import { formatBRL } from "@/lib/calculations/money";
import {
  chartData,
  shortBRL,
  type ChartStep,
} from "@/lib/panel/dashboard-text";
import { orderCountText } from "@/lib/panel/customer-text";
import type { SalesSummary } from "@/types/sales";
import { chartHeight } from "./chart-frame";

const tick = { fill: "var(--muted-foreground)", fontSize: "0.75rem" };

export type SalesChartProps = Pick<SalesSummary, "points"> & {
  step: ChartStep;
};

/** Enfeite para quem vê: o mesmo conteúdo está na tabela. */
export function SalesChart({ points, step }: SalesChartProps) {
  // Só é montado no navegador.
  const isAnimated = !matchMedia("(prefers-reduced-motion: reduce)").matches;

  return (
    <div aria-hidden="true" className={`${chartHeight} min-w-0`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={chartData(points, step)}
          accessibilityLayer={false}
          margin={{ top: 8, right: 0, bottom: 0, left: 0 }}
        >
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis
            dataKey="label"
            tick={tick}
            tickLine={false}
            stroke="var(--border)"
            interval="preserveStartEnd"
            minTickGap={8}
          />
          <YAxis
            width="auto"
            tick={tick}
            tickLine={false}
            axisLine={false}
            tickFormatter={shortBRL}
          />
          <Tooltip
            content={ChartTip}
            cursor={{ fill: "var(--muted)" }}
            isAnimationActive={isAnimated}
          />
          <Bar
            dataKey="salesCents"
            fill="var(--primary)"
            radius={[3, 3, 0, 0]}
            maxBarSize={40}
            isAnimationActive={isAnimated}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function ChartTip({ active, payload }: TooltipContentProps) {
  if (!active || !payload?.length) return null;
  const { label, salesCents, orders } = payload[0].payload;

  return (
    <div className="rounded-md border bg-card px-3 py-2 text-sm text-card-foreground tabular-nums">
      <p className="font-semibold">{label}</p>
      <p>{formatBRL(salesCents)}</p>
      <p className="text-muted-foreground">{orderCountText(orders)}</p>
    </div>
  );
}
