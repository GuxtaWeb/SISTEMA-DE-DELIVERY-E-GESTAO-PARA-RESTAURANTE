"use client";

import { TotalsList } from "@/components/store/totals-list";
import { useCartTotals } from "@/hooks/use-cart-totals";
import { hasDelivery } from "@/lib/calculations/delivery";
import { describeMinimum } from "@/lib/checkout/blocker";
import type { CartLine } from "@/types/cart";
import type { Fulfillment } from "@/types/restaurant";
import { DeliveryEstimate } from "./delivery-estimate";

type Props = { lines: CartLine[]; fulfillment: Fulfillment };

/** Os valores do carrinho, com a taxa que o CEP guardado já permite saber. */
export function CartTotals({ lines, fulfillment }: Props) {
  const { totals, served } = useCartTotals(lines, fulfillment.delivery);
  const minimum = served && describeMinimum(totals, served);

  return (
    <TotalsList totals={totals}>
      {hasDelivery(fulfillment.delivery) ? (
        <DeliveryEstimate served={served} fulfillment={fulfillment} />
      ) : (
        fulfillment.acceptsPickup && (
          <p className="text-sm text-muted-foreground">
            Só retirada no balcão, sem taxa.
          </p>
        )
      )}
      {minimum && (
        <p className="rounded-lg bg-accent px-4 py-3 text-sm font-semibold text-accent-foreground">
          {minimum}
        </p>
      )}
    </TotalsList>
  );
}
