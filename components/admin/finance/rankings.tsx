import { formatBRL } from "@/lib/calculations/money";
import { soldText } from "@/lib/panel/dashboard-text";
import { EXPENSE_CATEGORY, shareText } from "@/lib/panel/finance-text";
import { METHOD } from "@/lib/orders/payment";
import { countText } from "@/lib/utils/count";
import type { FinancialSummary } from "@/types/finance";
import type { Cents } from "@/types/order";
import type { SalesSummary } from "@/types/sales";
import { ChartCard } from "./chart-card";
import { HorizontalBars } from "./horizontal-bars";
import { NumbersTable } from "./numbers-table";

const note = "text-sm text-muted-foreground";
const sum = (values: Cents[]) => values.reduce((a, b) => a + b, 0);

/** Os produtos chegam ordenados por quantidade, e assim ficam. */
export function TopProducts({
  products,
  salesCents,
}: {
  products: SalesSummary["topProducts"];
  /** A receita de vendas do período inteiro. */
  salesCents: Cents;
}) {
  return (
    <ChartCard
      title="Produtos mais vendidos"
      empty={products.length === 0 && "Nenhuma venda neste período"}
    >
      <p className={note}>
        Em ordem de quantidade vendida. A barra é o valor, e a porcentagem é da
        receita de vendas do período.
      </p>
      <HorizontalBars
        totalCents={salesCents}
        items={products.map((product) => ({
          name: product.name,
          cents: product.salesCents,
          detail: soldText(product.quantity),
        }))}
      />
      <NumbersTable
        about="dos produtos mais vendidos"
        caption="Produtos mais vendidos, em ordem de quantidade"
        columns={["Produto", "Quantidade", "Valor", "% da receita"]}
        rows={products.map((product) => [
          product.name,
          countText(product.quantity),
          formatBRL(product.salesCents),
          shareText(product.salesCents, salesCents) ?? "—",
        ])}
      />
    </ChartCard>
  );
}

export function PaymentMethods({
  payments,
}: {
  payments: FinancialSummary["payments"];
}) {
  const sorted = [...payments].sort((a, b) => b.totalCents - a.totalCents);
  const totalCents = sum(sorted.map((payment) => payment.totalCents));

  return (
    <ChartCard
      title="Formas de pagamento"
      empty={
        sorted.every((payment) => payment.orders === 0) &&
        "Nenhuma venda neste período"
      }
    >
      <p className={note}>
        Do total pago pelos clientes, com a taxa de entrega.
      </p>
      <HorizontalBars
        totalCents={totalCents}
        items={sorted.map((payment) => ({
          name: METHOD[payment.method],
          cents: payment.totalCents,
        }))}
      />
      <NumbersTable
        about="das formas de pagamento"
        caption="Total pago por forma de pagamento, com a taxa de entrega"
        columns={["Forma", "Pedidos", "Valor", "% do total"]}
        rows={sorted.map((payment) => [
          METHOD[payment.method],
          countText(payment.orders),
          formatBRL(payment.totalCents),
          shareText(payment.totalCents, totalCents) ?? "—",
        ])}
      />
    </ChartCard>
  );
}

export function ExpenseCategories({
  categories,
}: {
  categories: FinancialSummary["categories"];
}) {
  const sorted = categories
    .filter((category) => category.amountCents > 0)
    .sort((a, b) => b.amountCents - a.amountCents);
  const totalCents = sum(sorted.map((category) => category.amountCents));

  return (
    <ChartCard
      title="Despesas por categoria"
      empty={sorted.length === 0 && "Nenhuma despesa neste período"}
    >
      <p className={note}>A porcentagem é do total de despesas do período.</p>
      <HorizontalBars
        totalCents={totalCents}
        items={sorted.map(({ category, amountCents }) => ({
          name: EXPENSE_CATEGORY[category],
          cents: amountCents,
        }))}
      />
      <NumbersTable
        about="das despesas por categoria"
        caption="Despesas por categoria"
        columns={["Categoria", "Valor", "% das despesas"]}
        rows={sorted.map(({ category, amountCents }) => [
          EXPENSE_CATEGORY[category],
          formatBRL(amountCents),
          shareText(amountCents, totalCents) ?? "—",
        ])}
      />
    </ChartCard>
  );
}
