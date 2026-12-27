"use client";

import { useEffect, useRef, useState } from "react";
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

// A cor vem do texto em volta: é a que o contraste forçado sabe trocar.
const tick = { fill: "currentColor", fontSize: "0.75rem" };

export type SalesChartProps = Pick<SalesSummary, "points"> & {
  step: ChartStep;
};

/**
 * Quantos pixels vale 1rem agora. O Recharts mede a letra do eixo uma vez, ao
 * montar, e reserva um espaço fixo para ela: o valor serve de chave para medir
 * de novo e dá ao eixo de baixo o espaço da letra em uso.
 */
function useRem() {
  const probe = useRef<HTMLSpanElement>(null);
  const [rem, setRem] = useState(16);

  useEffect(() => {
    const observer = new ResizeObserver(([{ contentRect }]) =>
      setRem(contentRect.width),
    );
    observer.observe(probe.current!);
    return () => observer.disconnect();
  }, []);

  return [probe, rem] as const;
}

/** Enfeite para quem vê: o mesmo conteúdo está na tabela. */
export function SalesChart({ points, step }: SalesChartProps) {
  // Só é montado no navegador.
  const isAnimated = !matchMedia("(prefers-reduced-motion: reduce)").matches;
  const [probe, rem] = useRem();

  return (
    <div
      aria-hidden="true"
      className={`${chartHeight} relative min-w-0 text-muted-foreground`}
    >
      <span ref={probe} className="absolute w-[1rem]" />
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          key={rem}
          data={chartData(points, step)}
          accessibilityLayer={false}
          margin={{ top: 8, right: 0, bottom: 0, left: 0 }}
        >
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis
            dataKey="label"
            tick={tick}
            tickLine={false}
            // Com a letra de sempre (16) dá o padrão do Recharts: 30, 6 e 2.
            height={rem * 1.875}
            tickSize={6}
            tickMargin={rem / 2 - 6}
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
