import type { ReactNode } from "react";
import { SalesChartSlot } from "@/components/admin/dashboard/sales-chart-slot";
import { financeReport } from "@/lib/calculations/finance";
import { formatBRL } from "@/lib/calculations/money";
import { crossesYear, stepLabel } from "@/lib/panel/dashboard-text";
import { countText } from "@/lib/utils/count";
import type { FinancialSummary, FinanceStep } from "@/types/finance";
import { ChartCard } from "./chart-card";
import { NumbersTable } from "./numbers-table";

const STEP = {
  day: { name: "dia", column: "Dia", note: null },
  week: {
    name: "semana",
    column: "Semana de",
    note: "A semana começa na segunda. A primeira e a última só somam os dias do período.",
  },
  month: {
    name: "mês",
    column: "Mês",
    note: "O primeiro e o último mês só somam os dias do período.",
  },
} as const;

export function RevenueByStep({
  summary: { completedOrders, points },
  step,
  controls,
}: {
  summary: FinancialSummary;
  step: FinanceStep;
  /** A escolha do passo, na tela que tem uma. */
  controls?: ReactNode;
}) {
  const { name, column, note } = STEP[step];
  const hasYear = crossesYear(points);
  const rows = points.map((point) => ({
    ...point,
    salesCents: financeReport({
      ...point,
      completedOrders: point.orders,
      cancelledOrders: 0,
    }).salesCents,
  }));

  return (
    <ChartCard
      title="Receita de vendas"
      empty={completedOrders === 0 && "Nenhuma venda neste período"}
    >
      {controls}
      <p className="text-sm text-muted-foreground">
        Por {name}, já com desconto e sem a taxa de entrega.
        {note && ` ${note}`}
      </p>
      <SalesChartSlot points={rows} step={step} />
      <NumbersTable
        about="da receita de vendas"
        caption={`Receita de vendas por ${name}`}
        columns={[column, "Pedidos", "Bruto", "Descontos", "Receita"]}
        rows={rows.map((row) => [
          stepLabel(row.at, step, hasYear),
          countText(row.orders),
          formatBRL(row.grossCents),
          formatBRL(row.discountCents),
          formatBRL(row.salesCents),
        ])}
      />
    </ChartCard>
  );
}
