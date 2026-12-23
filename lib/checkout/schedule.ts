import { SLOT_GONE } from "@/lib/validations/checkout";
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

/** O horário escolhido saiu. Pode ter saído com todos: o dono desligou o agendamento. */
export function slotGoneText({
  isOffered,
  isOpen,
}: {
  isOffered: boolean;
  isOpen: boolean;
}): string {
  if (isOffered) return SLOT_GONE;
  return `Esse horário não está mais disponível, e não há outro para marcar. ${
    isOpen
      ? "Para pedir para agora, finalize de novo."
      : "O carrinho fica guardado."
  }`;
}
