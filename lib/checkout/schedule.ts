import type { CheckoutForm } from "@/types/checkout";
import type { DeliveryQuote, Restaurant } from "@/types/restaurant";

/**
 * A antecedência mínima de um horário marcado. Sem saber a região, vale a mais
 * demorada: assim nenhum horário mostrado some quando o CEP chega.
 */
export function leadMinutes(
  { delivery, pickupMinutes }: Pick<Restaurant, "delivery" | "pickupMinutes">,
  receiving: CheckoutForm["receiving"],
  served: Pick<
    Extract<DeliveryQuote, { status: "served" }>,
    "etaMinutes"
  > | null,
): number {
  if (receiving === "pickup") return pickupMinutes ?? 0;
  if (served) return served.etaMinutes ?? 0;
  return Math.max(
    0,
    ...delivery.zones
      .filter(({ isActive }) => isActive)
      .map(({ etaMinutes }) => etaMinutes ?? 0),
  );
}
