"use client";

import { LeaderLine } from "@/components/store/leader-line";
import { useCartTotals } from "@/hooks/use-cart-totals";
import { formatBRL } from "@/lib/calculations/money";
import { missingForMinimumCents } from "@/lib/calculations/order-totals";
import type { CartLine } from "@/types/cart";
import type { Fulfillment } from "@/types/restaurant";
import { DeliveryEstimate } from "./delivery-estimate";

type Props = { lines: CartLine[]; fulfillment: Fulfillment };

/** Como se chega ao total: produtos, promoções e entrega. */
export function CartTotals({ lines, fulfillment }: Props) {
  const { totals, served } = useCartTotals(lines, fulfillment.delivery);
  const missingCents = served
    ? missingForMinimumCents(totals, served.minOrderCents)
    : 0;

  return (
    <div className="space-y-2">
      <LeaderLine
        label={<span>Subtotal</span>}
        value={formatBRL(totals.subtotalCents)}
      />
      {totals.discountCents > 0 && (
        <LeaderLine
          label={<span>Promoções</span>}
          value={`− ${formatBRL(totals.discountCents)}`}
        />
      )}
      <DeliveryEstimate served={served} fulfillment={fulfillment} />
      {missingCents > 0 && served && (
        <p className="rounded-lg bg-accent px-4 py-3 text-sm text-accent-foreground">
          Faltam <strong>{formatBRL(missingCents)}</strong> para o pedido mínimo
          de {formatBRL(served.minOrderCents)} em {served.zoneName}.
        </p>
      )}
    </div>
  );
}
