import { hasDelivery } from "@/lib/calculations/delivery";
import { formatBRL } from "@/lib/calculations/money";
import { missingForMinimumCents } from "@/lib/calculations/order-totals";
import { describeStatus, NO_HOURS } from "@/lib/restaurant/hours-text";
import type { CartLine } from "@/types/cart";
import type { Cents, OrderTotals } from "@/types/order";
import type { Restaurant, StoreStatus } from "@/types/restaurant";

/** A região que vai receber, com o mínimo dela. */
type Served = { minOrderCents: Cents; zoneName: string };

/** Banco recém-criado: falta o dono preencher as Configurações. */
export const NO_PAYMENTS =
  "O restaurante ainda não informou como receber o pagamento.";
export const NO_DELIVERY = "O restaurante ainda não informou onde entrega.";

type Situation = {
  restaurant?: Pick<Restaurant, "payments" | "delivery" | "acceptsPickup">;
  status: StoreStatus;
  lines: Pick<CartLine, "problem">[];
  totals: OrderTotals;
  /** Null quando é retirada ou ainda não há endereço. */
  served: Served | null;
  /** Fechada pelo horário, ainda dá para marcar. */
  canSchedule?: boolean;
};

/** O que impede de finalizar, fora os campos. Null quando está liberado. */
export function describeBlocker({
  restaurant,
  status,
  lines,
  totals,
  served,
  canSchedule = false,
}: Situation): string | null {
  if (!status.isOpen && !canSchedule) {
    if (status.isMissingHours) return NO_HOURS;
    return status.nextOpening
      ? `Fechado agora. ${describeStatus(status)}.`
      : `${describeStatus(status)}.`;
  }
  if (restaurant) {
    const { payments, delivery, acceptsPickup } = restaurant;
    if (payments.length === 0) return NO_PAYMENTS;
    if (!acceptsPickup && !hasDelivery(delivery)) return NO_DELIVERY;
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
