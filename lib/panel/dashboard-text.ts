import type { SalesSummary } from "@/types/sales";

const MONTHS = "jan fev mar abr mai jun jul ago set out nov dez".split(" ");

/** O texto do banco já é local: cortado, sem passar por `Date`. */
export function stepLabel(at: string, step: SalesSummary["step"]): string {
  if (step === "hour") return `${Number(at.slice(11, 13))}h`;
  const [year, month, day] = at.split("-");
  return step === "day" ? `${day}/${month}` : `${MONTHS[+month - 1]}/${year}`;
}

export const soldText = (quantity: number) =>
  quantity === 1 ? "1 vendido" : `${quantity} vendidos`;
