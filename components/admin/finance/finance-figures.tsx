import type { ReactNode } from "react";
import {
  FigureCard,
  gridStyle,
} from "@/components/admin/dashboard/figure-card";
import { figureStyle } from "@/components/admin/dashboard/money-value";
import type { FinanceReport } from "@/lib/calculations/finance";
import { formatBRL } from "@/lib/calculations/money";
import { countText } from "@/lib/utils/count";
import type { Cents } from "@/types/order";
import { ChartCard } from "./chart-card";

/** Os oito indicadores do período. */
export function FinanceFigures({ report }: { report: FinanceReport }) {
  return (
    <ul aria-label="Indicadores" className={gridStyle}>
      <Figure label="Faturamento bruto" note="antes dos descontos, sem a taxa de entrega">
        {formatBRL(report.grossCents)}
      </Figure>
      <Figure label="Descontos">{formatBRL(report.discountCents)}</Figure>
      <Figure label="Vendas concluídas">
        {countText(report.completedOrders)}
      </Figure>
      <Figure label="Pedidos cancelados" note="não entram em nenhum valor">
        {countText(report.cancelledOrders)}
      </Figure>
      <Figure label="Ticket médio" note="receita de vendas por venda concluída">
        {report.averageTicketCents === null ? (
          <>
            <span aria-hidden="true">—</span>
            <span className="sr-only">sem vendas</span>
          </>
        ) : (
          formatBRL(report.averageTicketCents)
        )}
      </Figure>
      <Figure label="Taxas de entrega">
        {formatBRL(report.deliveryFeeCents)}
      </Figure>
      <Figure label="Despesas">{formatBRL(report.expenseCents)}</Figure>
      <Figure
        label="Resultado operacional estimado"
        note="não inclui impostos nem custos não lançados"
      >
        {formatBRL(report.operatingResultCents)}
      </Figure>
    </ul>
  );
}

function Figure({
  label,
  note,
  children,
}: {
  label: string;
  note?: string;
  children: ReactNode;
}) {
  return (
    <FigureCard label={label} note={note}>
      <p className={figureStyle}>{children}</p>
    </FigureCard>
  );
}

/** A conta como se faz no papel, uma linha por parcela. */
export function FinanceMath({ report }: { report: FinanceReport }) {
  return (
    <ChartCard title="A conta do período">
      <dl className="flex flex-col tabular-nums">
        <Line name="Faturamento bruto" cents={report.grossCents} />
        <Line sign="−" name="Descontos" cents={report.discountCents} />
        <Line sign="=" name="Receita de vendas" cents={report.salesCents} />
        <Line
          sign="+"
          name="Taxas de entrega"
          cents={report.deliveryFeeCents}
        />
        <Line sign="−" name="Despesas" cents={report.expenseCents} />
        <Line
          sign="="
          name="Resultado operacional estimado"
          cents={report.operatingResultCents}
        />
      </dl>
      <p className="text-sm text-muted-foreground">
        O resultado não inclui impostos nem outros custos que não foram
        lançados.
      </p>
    </ChartCard>
  );
}

const SPOKEN = { "−": "menos", "+": "mais", "=": "igual a" };

function Line({
  sign,
  name,
  cents,
}: {
  sign?: keyof typeof SPOKEN;
  name: string;
  cents: Cents;
}) {
  return (
    <div
      className={`flex flex-wrap justify-between gap-x-4 py-1.5 ${sign === "=" ? "border-t font-semibold" : ""}`}
    >
      <dt className="flex min-w-0 gap-2">
        <span aria-hidden="true" className="w-[1ch] shrink-0">
          {sign}
        </span>
        <span className="min-w-0">
          {sign && <span className="sr-only">{SPOKEN[sign]} </span>}
          {name}
        </span>
      </dt>
      <dd className="ml-auto">{formatBRL(cents)}</dd>
    </div>
  );
}
