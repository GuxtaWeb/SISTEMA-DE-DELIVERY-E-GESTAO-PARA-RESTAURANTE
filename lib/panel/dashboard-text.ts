import { countText } from "@/lib/utils/count";
import type { FinanceStep } from "@/types/finance";
import type { SalesSummary } from "@/types/sales";

const MONTHS = "jan fev mar abr mai jun jul ago set out nov dez".split(" ");

/** Os passos do início do painel e os do financeiro. */
export type ChartStep = SalesSummary["step"] | FinanceStep;

/** Com dias de dois anos, "29/12" e "05/01" pareceriam fora de ordem. */
export const crossesYear = (points: { at: string }[]) =>
  points.length > 0 &&
  points[0].at.slice(0, 4) !== points[points.length - 1].at.slice(0, 4);

/** O texto do banco já é local: cortado, sem passar por `Date`. */
export function stepLabel(
  at: string,
  step: ChartStep,
  hasYear = false,
): string {
  if (step === "hour") return `${Number(at.slice(11, 13))}h`;
  const [year, month, day] = at.split("-");
  // A semana vem com a data da segunda-feira.
  if (step === "month") return `${MONTHS[+month - 1]}/${year}`;
  return `${day}/${month}${hasYear ? `/${year.slice(2)}` : ""}`;
}

export const soldText = (quantity: number) =>
  quantity === 1 ? "1 vendido" : `${countText(quantity)} vendidos`;

const compact = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  notation: "compact",
  minimumFractionDigits: 0,
  maximumFractionDigits: 1,
});

/** Para o eixo do gráfico: "R$ 1,5 mil". */
export const shortBRL = (cents: number) => compact.format(cents / 100);

export function chartData(points: SalesSummary["points"], step: ChartStep) {
  const hasYear = crossesYear(points);
  return points.map(({ at, orders, salesCents }) => ({
    label: stepLabel(at, step, hasYear),
    orders,
    salesCents,
  }));
}
