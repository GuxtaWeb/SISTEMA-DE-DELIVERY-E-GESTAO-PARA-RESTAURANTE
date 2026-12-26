"use client";

import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { useCartTotals } from "@/hooks/use-cart-totals";
import { hasDelivery } from "@/lib/calculations/delivery";
import { formatBRL } from "@/lib/calculations/money";
import { NO_DELIVERY } from "@/lib/checkout/blocker";
import type { CartLine } from "@/types/cart";
import type { Fulfillment } from "@/types/restaurant";

type Props = {
  lines: CartLine[];
  fulfillment: Fulfillment;
  onLeave?: () => void;
};

/** Se não couber ao lado do total, desce e ocupa a linha no celular. */
const buttonLayout = "grow max-[19rem]:px-4 sm:ml-auto sm:grow-0";

/** Total e o próximo passo, sempre à vista no fim do carrinho. */
export function CheckoutBar({ lines, fulfillment, onLeave }: Props) {
  const { delivery, acceptsPickup } = fulfillment;
  const { totals, served } = useCartTotals(lines, delivery);
  const canDeliver = hasDelivery(delivery);
  const reason =
    !canDeliver && !acceptsPickup
      ? NO_DELIVERY
      : lines.some(({ problem }) => problem !== null)
        ? "Falta resolver os itens marcados."
        : null;

  return (
    <>
      {reason && (
        <p className="mb-3 text-sm font-semibold text-destructive">
          {reason}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <div>
          <p className="text-sm text-muted-foreground">
            {served || !canDeliver ? "Total" : "Total sem a entrega"}
          </p>
          <p
            key={totals.totalCents}
            className="animate-roll font-display text-2xl/tight tabular-nums max-[19rem]:text-xl/tight"
          >
            {formatBRL(totals.totalCents)}
          </p>
        </div>
        {reason ? (
          <Button size="lg" disabled className={buttonLayout}>
            Fechar pedido
          </Button>
        ) : (
          <Link
            href="/checkout"
            onClick={onLeave}
            className={buttonVariants({ size: "lg", className: buttonLayout })}
          >
            Fechar pedido
          </Link>
        )}
      </div>
    </>
  );
}
