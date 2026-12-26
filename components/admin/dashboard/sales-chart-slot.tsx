"use client";

import dynamic from "next/dynamic";
import type { SalesSummary } from "@/types/sales";
import { chartHeight } from "./chart-frame";

/** Sem rede para baixar o desenho, a tela segue com a tabela. */
function ChartFailed() {
  return (
    <p className="text-sm text-muted-foreground">
      O gráfico não carregou. Os números estão logo abaixo.
    </p>
  );
}

const SalesChart = dynamic(
  () =>
    import("./sales-chart")
      .then((module) => module.SalesChart)
      .catch(() => ChartFailed),
  {
    ssr: false,
    loading: () => (
      <div
        aria-hidden="true"
        className={`${chartHeight} rounded-md bg-muted`}
      />
    ),
  },
);

export function SalesChartSlot(
  props: Pick<SalesSummary, "points" | "step">,
) {
  return <SalesChart {...props} />;
}
