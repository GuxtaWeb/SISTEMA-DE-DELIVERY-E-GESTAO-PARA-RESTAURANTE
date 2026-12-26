import type { FinanceStep } from "@/types/finance";
import type { SalesSummary } from "@/types/sales";

const MONTHS = "jan fev mar abr mai jun jul ago set out nov dez".split(" ");

/** Os passos do início do painel e os do financeiro. */
export type ChartStep = SalesSummary["step"] | FinanceStep;

/** O texto do banco já é local: cortado, sem passar por `Date`. */
export function stepLabel(at: string, step: ChartStep): string {
  if (step === "hour") return `${Number(at.slice(11, 13))}h`;
  const [year, month, day] = at.split("-");
  // A semana vem com a data da segunda-feira.
  return step === "month" ? `${MONTHS[+month - 1]}/${year}` : `${day}/${month}`;
}

export const soldText = (quantity: number) =>
  quantity === 1 ? "1 vendido" : `${quantity} vendidos`;

const compact = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  notation: "compact",
  minimumFractionDigits: 0,
  maximumFractionDigits: 1,
});

/** Para o eixo do gráfico: "R$ 1,5 mil". */
export const shortBRL = (cents: number) => compact.format(cents / 100);

export const chartData = (points: SalesSummary["points"], step: ChartStep) =>
  points.map(({ at, orders, salesCents }) => ({
    label: stepLabel(at, step),
    orders,
    salesCents,
  }));
