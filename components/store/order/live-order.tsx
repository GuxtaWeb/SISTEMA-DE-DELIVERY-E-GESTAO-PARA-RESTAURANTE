"use client";

import {
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { wasRepeated } from "@/lib/orders/repeated-order";
import { watchOrder } from "@/lib/orders/watch-order";
import type { PublicOrder } from "@/types/order";
import type { Restaurant } from "@/types/restaurant";
import { OrderScreen, UpdatingNotice } from "./order-screen";

type Props = {
  token: string;
  order: PublicOrder;
  phone: Restaurant["phone"];
  whatsapp: Restaurant["whatsapp"];
  timeZone: string;
  now: number;
  header: ReactNode;
};

/** A marca é posta antes de chegar aqui: não há mudança para escutar. */
const subscribe = () => () => {};

/** A página do pedido, mudando sozinha. */
export function LiveOrder({ token, order, now, ...props }: Props) {
  const [latest, setLatest] = useState({ order, now });
  const [isUpdating, setUpdating] = useState(false);
  const isRepeated = useSyncExternalStore(
    subscribe,
    () => wasRepeated(token),
    () => false,
  );

  useEffect(
    () =>
      watchOrder({
        token,
        onOrder: (order) => setLatest({ order, now: Date.now() }),
        onUpdating: setUpdating,
      }),
    [token],
  );

  return (
    <OrderScreen
      {...props}
      {...latest}
      notice={
        <>
          {isRepeated && (
            <p className="mt-2 rounded-lg bg-accent px-4 py-3 text-pretty text-accent-foreground">
              Este pedido já tinha chegado na tentativa anterior, e não enviamos
              outro. O que você mudou depois não entrou nele.
            </p>
          )}
          <UpdatingNotice isUpdating={isUpdating} />
        </>
      }
    />
  );
}
