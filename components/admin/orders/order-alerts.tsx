"use client";

import { BellRing, WifiOff, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatBRL } from "@/lib/calculations/money";
import { customerText } from "@/lib/orders/customer";
import { CONTENT_ID } from "@/components/admin/shell/content-id";
import type { AdminOrder } from "@/types/order";
import { useOrdersIfAny } from "./orders-source";
import styles from "./orders.module.css";
import { describeArrivals } from "./use-arrivals";

type Props = {
  /** Só a tela de Pedidos passa: abre no lugar. Sem ele, navega até lá. */
  onSelect?: (order: AdminOrder) => void;
  /** Para onde vai o foco de quem dispensa um aviso. */
  onDismiss?: () => void;
};

const focusContent = () =>
  document.getElementById(CONTENT_ID)?.focus({ preventScroll: true });

/** Sem conexão, pedido novo e o que não salvou, em qualquer tela do painel. */
export function OrderAlerts({ onSelect, onDismiss = focusContent }: Props) {
  const source = useOrdersIfAny();
  if (!source) return null;

  const { isLive, isStuck, fresh, notices, dismiss, dropNotice } = source;
  const orders = source.orders ?? [];
  const select = onSelect ?? source.openOrder;
  // Fora de Pedidos, só a falta de conexão interessa.
  const isOff = isStuck || (!isLive && Boolean(onSelect));

  return (
    <div className="flex-none" data-above-notices>
      <div role="status">
        {isOff && (
          <p className={styles.offline} data-stuck={isStuck || undefined}>
            <WifiOff
              className="size-4 shrink-0"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            {isStuck
              ? "Sem conexão. Os pedidos podem estar desatualizados."
              : "Sem tempo real. Conferindo a cada 30 segundos."}
          </p>
        )}
      </div>

      {fresh.length > 0 && (
        <div className={`${styles.banner} animate-roll`}>
          <BellRing
            className="size-6 shrink-0 max-sm:hidden"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <ArrivalText orders={fresh} />
          <Button
            variant="secondary"
            size="lg"
            className="px-4"
            onClick={() => select(fresh[0])}
          >
            Ver pedido
          </Button>
          <Button
            variant="bare"
            size="icon-lg"
            aria-label="Dispensar aviso de pedido novo"
            onClick={() => {
              dismiss();
              onDismiss();
            }}
          >
            <X strokeWidth={1.75} aria-hidden="true" />
          </Button>
        </div>
      )}

      <div role="alert">
        {notices.map(({ orderId, number, text, isElsewhere }) => {
          const order = orders.find(({ id }) => id === orderId);
          return (
            isElsewhere && (
              <div key={orderId} className={styles.elsewhere}>
                <p className="min-w-0 flex-1 basis-60 font-semibold wrap-anywhere">
                  Pedido {number}: {text}
                </p>
                {order && (
                  <Button
                    variant="outline"
                    size="lg"
                    onClick={() => {
                      dropNotice(orderId);
                      select(order);
                    }}
                  >
                    Ver pedido {number}
                  </Button>
                )}
                <Button
                  variant="bare"
                  size="icon-lg"
                  aria-label={`Dispensar aviso do pedido ${number}`}
                  onClick={() => {
                    dropNotice(orderId);
                    onDismiss();
                  }}
                >
                  <X strokeWidth={1.75} aria-hidden="true" />
                </Button>
              </div>
            )
          );
        })}
      </div>
    </div>
  );
}

/** O mesmo texto do aviso falado, em duas linhas: o valor nunca é cortado. */
function ArrivalText({ orders }: { orders: AdminOrder[] }) {
  const [{ number, customerName, totalCents }] = orders;
  return (
    <p className="min-w-0 flex-1 text-lg leading-tight font-bold">
      {orders.length > 1 ? (
        describeArrivals(orders)
      ) : (
        <>
          <span className="block">Pedido novo: {number}</span>
          <span className="flex gap-x-2 text-base font-semibold">
            <span className="truncate">{customerText(customerName)}</span>
            <span className="shrink-0 tabular-nums">
              {formatBRL(totalCents)}
            </span>
          </span>
        </>
      )}
    </p>
  );
}
