"use client";

import Link from "next/link";
import { useOrders } from "@/components/admin/orders/orders-source";
import { cardStyle } from "./figure-card";
import { figureStyle } from "./money-value";

/** Da mesma escuta dos pedidos que o painel já tem. */
export function PendingCard() {
  const { orders, pendingCount } = useOrders();

  return (
    <li className="flex min-w-0">
      <Link
        href="/admin/pedidos"
        className={`${cardStyle} block min-h-11 w-full focus-visible:outline-2`}
      >
        <span className="block text-sm text-muted-foreground underline underline-offset-4">
          Aguardando confirmação
        </span>{" "}
        <span className={`block ${figureStyle}`}>
          {orders === null ? (
            <>
              <span aria-hidden="true">…</span>
              <span className="sr-only">carregando</span>
            </>
          ) : (
            pendingCount
          )}
        </span>
      </Link>
    </li>
  );
}
