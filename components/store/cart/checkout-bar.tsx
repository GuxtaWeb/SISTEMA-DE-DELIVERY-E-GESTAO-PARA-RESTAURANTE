"use client";

import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { useCartTotals } from "@/hooks/use-cart-totals";
import { formatBRL } from "@/lib/calculations/money";
import type { CartLine } from "@/types/cart";
import type { DeliveryArea } from "@/types/restaurant";

type Props = {
  lines: CartLine[];
  delivery: DeliveryArea;
  onLeave?: () => void;
};

/** Total e o próximo passo, sempre à vista no fim do carrinho. */
export function CheckoutBar({ lines, delivery, onLeave }: Props) {
  const { totals, served } = useCartTotals(lines, delivery);
  const isBlocked = lines.some(({ problem }) => problem !== null);

  return (
    <>
      {isBlocked && (
        <p className="mb-3 text-sm font-semibold text-destructive">
          Falta resolver os itens marcados acima.
        </p>
      )}
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground">
            {served ? "Total" : "Total sem a entrega"}
          </p>
          <p
            key={totals.totalCents}
            className="animate-roll font-display text-2xl/tight tabular-nums"
          >
            {formatBRL(totals.totalCents)}
          </p>
        </div>
        {isBlocked ? (
          <Button size="lg" disabled>
            Fechar pedido
          </Button>
        ) : (
          <Link
            href="/checkout"
            onClick={onLeave}
            className={buttonVariants({ size: "lg" })}
          >
            Fechar pedido
          </Link>
        )}
      </div>
    </>
  );
}
