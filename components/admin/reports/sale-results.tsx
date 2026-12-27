import Link from "next/link";
import {
  cardStyle,
  FigureCard,
  gridStyle,
} from "@/components/admin/dashboard/figure-card";
import { MoneyValue } from "@/components/admin/dashboard/money-value";
import { ReadFailed } from "@/components/admin/dashboard/read-failed";
import { PageList } from "@/components/admin/expenses/page-list";
import { PageLinks } from "@/components/admin/page-links";
import { financeReport, type DayRange } from "@/lib/calculations/finance";
import { formatBRL } from "@/lib/calculations/money";
import { METHOD, paymentLabel } from "@/lib/orders/payment";
import { attempt } from "@/lib/panel/dashboard-reads";
import { dateTimeText, FULFILLMENT } from "@/lib/panel/report-files";
import { saleCountText, salePageCount } from "@/lib/panel/reports";
import type {
  FinanceStep,
  FinancialSummary,
  SoldOrder,
} from "@/types/finance";

/** Os totais do período e a página da lista. Um pode falhar sem o outro. */
export async function SaleResults({
  period: { from, to },
  page,
  timeZone,
  readSummary,
  readPage,
  pageHref,
}: {
  period: DayRange;
  page: number;
  timeZone: string;
  readSummary: (
    asked: DayRange & { step: FinanceStep },
  ) => Promise<FinancialSummary>;
  readPage: (
    asked: DayRange & { timeZone: string; page: number },
  ) => Promise<{ sales: SoldOrder[]; count: number; page: number }>;
  pageHref: (page: number) => string;
}) {
  const [summary, list] = await Promise.all([
    // Só servem os totais: mês é o passo mais curto.
    attempt(readSummary({ from, to, step: "month" }), "o financeiro"),
    attempt(readPage({ from, to, timeZone, page })),
  ]);

  return (
    <div className="flex flex-col gap-3">
      {summary ? (
        <Totals summary={summary} />
      ) : (
        <div className={cardStyle}>
          <ReadFailed text="Não deu para somar as vendas" />
        </div>
      )}
      {list ? (
        <SaleList {...list} timeZone={timeZone} pageHref={pageHref} />
      ) : (
        <ReadFailed text="Não deu para ler a lista de vendas" />
      )}
    </div>
  );
}

function Totals({ summary }: { summary: FinancialSummary }) {
  const { completedOrders, salesCents, deliveryFeeCents } =
    financeReport(summary);
  return (
    <ul className={gridStyle}>
      <FigureCard
        label="Receita de vendas"
        note={saleCountText(completedOrders)}
      >
        <MoneyValue cents={salesCents} />
      </FigureCard>
      <FigureCard label="Taxas de entrega">
        <MoneyValue cents={deliveryFeeCents} />
      </FigureCard>
    </ul>
  );
}

function SaleList({
  sales,
  count,
  page,
  timeZone,
  pageHref,
}: {
  sales: SoldOrder[];
  count: number;
  page: number;
  timeZone: string;
  pageHref: (page: number) => string;
}) {
  if (count === 0) {
    return (
      <p
        className={`${cardStyle} py-8 text-center text-pretty text-muted-foreground`}
      >
        Nenhuma venda concluída neste período.
      </p>
    );
  }

  const pages = salePageCount(count);
  return (
    <div className="flex flex-col gap-3">
      <PageList
        label={pages > 1 ? `Vendas, página ${page} de ${pages}` : "Vendas"}
        page={page}
      >
        {sales.map((sale) => (
          <li key={sale.id}>
            <SaleRow sale={sale} timeZone={timeZone} />
          </li>
        ))}
      </PageList>
      <PageLinks
        label="Páginas de vendas"
        page={page}
        pages={pages}
        pageHref={pageHref}
      />
    </div>
  );
}

function SaleRow({ sale, timeZone }: { sale: SoldOrder; timeZone: string }) {
  const { grossCents, discountCents, deliveryFeeCents, totalCents } = sale;
  const isDelivery = sale.fulfillment === "delivery";

  return (
    <Link
      href={`/admin/pedidos?pedido=${sale.number}`}
      className={`${cardStyle} flex min-h-11 flex-wrap justify-between gap-x-4 tabular-nums focus-visible:outline-2`}
    >
      <span className="font-semibold underline underline-offset-4">
        Pedido {sale.number}
      </span>{" "}
      <span className="font-semibold">{formatBRL(totalCents)}</span>{" "}
      <span className="flex basis-full flex-wrap gap-x-4 text-sm text-muted-foreground">
        <span>{dateTimeText(sale.completedAt, timeZone)}</span>{" "}
        <span>{FULFILLMENT[sale.fulfillment]}</span>{" "}
        <span>
          {METHOD[sale.paymentMethod]},{" "}
          {paymentLabel(sale.paymentStatus)}
        </span>
      </span>{" "}
      <span className="flex basis-full flex-wrap gap-x-4 text-sm">
        <span>Itens: {formatBRL(grossCents)}</span>{" "}
        {discountCents > 0 && <span>Desconto: {formatBRL(discountCents)}</span>}{" "}
        {isDelivery && <span>Entrega: {formatBRL(deliveryFeeCents)}</span>}
      </span>
    </Link>
  );
}

/** O lugar dos totais e da lista enquanto eles não chegam. */
export function SaleResultsSkeleton() {
  return (
    <div className="flex flex-col gap-3">
      <p role="status" className="sr-only">
        Carregando as vendas
      </p>
      <div aria-hidden="true" className="h-24 rounded-lg bg-muted" />
      {[0, 1, 2].map((row) => (
        <div key={row} aria-hidden="true" className="h-24 rounded-lg bg-muted" />
      ))}
    </div>
  );
}
