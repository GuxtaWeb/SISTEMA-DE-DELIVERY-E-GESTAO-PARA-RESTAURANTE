import { formatBRL } from "@/lib/calculations/money";
import { missingForMinimumCents } from "@/lib/calculations/order-totals";
import { describeStatus } from "@/lib/restaurant/hours-text";
import type { CartLine } from "@/types/cart";
import type { Cents, OrderTotals } from "@/types/order";
import type { StoreStatus } from "@/types/restaurant";

/** A região que vai receber, com o mínimo dela. */
type Served = { minOrderCents: Cents; zoneName: string };

type Situation = {
  status: StoreStatus;
  lines: Pick<CartLine, "problem">[];
  totals: OrderTotals;
  /** Null quando é retirada ou ainda não há endereço. */
  served: Served | null;
};

/** O que impede de finalizar, fora os campos. Null quando está liberado. */
export function describeBlocker({
  status,
  lines,
  totals,
  served,
}: Situation): string | null {
  if (!status.isOpen) {
    return status.nextOpening
      ? `Fechado agora. ${describeStatus(status)}.`
      : `${describeStatus(status)}.`;
  }
  if (lines.some(({ problem }) => problem !== null)) {
    return "Um item do carrinho mudou e precisa da sua atenção.";
  }
  return served && describeMinimum(totals, served);
}

/** "Faltam R$ 5,00 para o pedido mínimo…". Null quando já passou dele. */
export function describeMinimum(
  totals: OrderTotals,
  { minOrderCents, zoneName }: Served,
): string | null {
  const missingCents = missingForMinimumCents(totals, minOrderCents);
  if (missingCents === 0) return null;
  return `Faltam ${formatBRL(missingCents)} para o pedido mínimo de ${formatBRL(minOrderCents)} em ${zoneName}.`;
}
