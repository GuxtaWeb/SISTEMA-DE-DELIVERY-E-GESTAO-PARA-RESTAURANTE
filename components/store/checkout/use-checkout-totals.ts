import { useWatch } from "react-hook-form";
import { quoteDelivery } from "@/lib/calculations/delivery";
import { priceCart } from "@/lib/cart/cart-lines";
import type { CartLine } from "@/types/cart";
import type { CheckoutForm } from "@/types/checkout";
import type { DeliveryArea } from "@/types/restaurant";

/** Taxa e total com o endereço digitado até agora. */
export function useCheckoutTotals(lines: CartLine[], delivery: DeliveryArea) {
  const [receiving, cep, neighborhood] = useWatch<
    CheckoutForm,
    ["receiving", "cep", "neighborhood"]
  >({ name: ["receiving", "cep", "neighborhood"] });

  const quote =
    receiving === "delivery"
      ? quoteDelivery(delivery, { cep, neighborhood })
      : null;
  const served = quote?.status === "served" ? quote : null;

  return {
    receiving,
    quote,
    served,
    totals: priceCart(lines, served?.feeCents ?? 0),
  };
}
