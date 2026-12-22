import type { DeliveryQuote } from "@/types/restaurant";

type Refusal = Exclude<DeliveryQuote["status"], "served">;
type Context = {
  acceptsPickup: boolean;
  /** Já se sabe o bairro, ou só o CEP? */
  hasNeighborhood: boolean;
};

/** Por que ainda não há taxa para esse endereço, e o que fazer. */
export function describeRefusal(
  status: Refusal,
  { acceptsPickup, hasNeighborhood }: Context,
): string {
  if (status === "invalid_cep") return "Confira o CEP: são 8 números.";
  if (status === "not_served" && !hasNeighborhood) {
    return "Nesse CEP a taxa depende do bairro. Ela aparece com o endereço.";
  }
  return `Ainda não entregamos nesse endereço.${acceptsPickup ? " Quer retirar no balcão?" : ""}`;
}
