import type { ReactNode } from "react";
import { formatBRL } from "@/lib/calculations/money";
import { crossesYear, soldText, stepLabel } from "@/lib/panel/dashboard-text";
import { countText } from "@/lib/utils/count";
import type { SalesSummary } from "@/types/sales";
import { cardStyle, FigureCard, gridStyle } from "./figure-card";
import { figureStyle } from "./money-value";

const STEP = { hour: "hora", day: "dia", month: "mês" } as const;
const cell = "px-[min(0.5rem,1.5vw)] py-2 align-top";

/** `chart` é o desenho; o conteúdo em texto é a tabela. */
export function PeriodNumbers({
  summary: {
    orders,
    salesCents,
    deliveryFeeCents,
    averageTicketCents,
    step,
    points,
    topProducts,
  },
  chart,
}: {
  summary: SalesSummary;
  chart?: ReactNode;
}) {
  const hasYear = crossesYear(points);

  return (
    <div className="flex flex-col gap-4">
      <ul className={gridStyle}>
        <FigureCard
          label="Receita de vendas"
          note="já com desconto, sem a taxa de entrega"
        >
          <p className={figureStyle}>{formatBRL(salesCents)}</p>
        </FigureCard>
        <FigureCard label="Pedidos concluídos">
          <p className={figureStyle}>{countText(orders)}</p>
        </FigureCard>
        <FigureCard label="Ticket médio">
          <p className={figureStyle}>
            {averageTicketCents === null ? (
              <>
                <span aria-hidden="true">—</span>
                <span className="sr-only">sem vendas</span>
              </>
            ) : (
              formatBRL(averageTicketCents)
            )}
          </p>
        </FigureCard>
        <FigureCard label="Taxas de entrega">
          <p className={figureStyle}>{formatBRL(deliveryFeeCents)}</p>
        </FigureCard>
      </ul>

      {orders === 0 ? (
        <p className={`${cardStyle} text-center text-muted-foreground`}>
          Nenhuma venda neste período
        </p>
      ) : (
        <>
          <div className={cardStyle}>
            <h3 className="mb-2 font-semibold">Mais vendidos</h3>
            <ol className="flex list-inside list-decimal flex-col gap-2 tabular-nums">
              {/* Dois produtos podem ter o mesmo nome: a chave é a posição. */}
              {topProducts.map((product, position) => (
                <li key={position}>
                  <span className="font-semibold">{product.name}</span>{" "}
                  <span className="flex flex-wrap gap-x-4 text-sm text-muted-foreground">
                    <span>{soldText(product.quantity)}</span>{" "}
                    <span>{formatBRL(product.salesCents)}</span>
                  </span>
                </li>
              ))}
            </ol>
          </div>

          <div className={cardStyle}>
            <h3 className="mb-2 font-semibold">Vendas</h3>
            {chart}
            <details>
              <summary className="min-h-11 cursor-pointer rounded-md py-2.5 underline underline-offset-4 focus-visible:outline-2">
                Ver os números
              </summary>
              <table className="w-full text-left text-sm tabular-nums">
                <caption className="sr-only">Vendas por {STEP[step]}</caption>
                <thead>
                  <tr className="border-b">
                    <th scope="col" className={cell}>
                      Quando
                    </th>
                    <th scope="col" className={cell}>
                      Pedidos
                    </th>
                    <th scope="col" className={cell}>
                      Valor
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {points.map((point) => (
                    <tr key={point.at} className="border-b last:border-0">
                      <th scope="row" className={`${cell} font-normal`}>
                        {stepLabel(point.at, step, hasYear)}
                      </th>
                      <td className={cell}>{countText(point.orders)}</td>
                      <td className={cell}>{formatBRL(point.salesCents)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          </div>
        </>
      )}
    </div>
  );
}
