"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { formatBRL } from "@/lib/calculations/money";
import {
  dismiss,
  forgetOrders,
  receive,
  watch,
  type Arrivals,
} from "@/lib/orders/arrivals";
import { customerText } from "@/lib/orders/customer";
import { announce } from "@/lib/utils/announce";
import type { AdminOrder } from "@/types/order";
import { playArrival } from "./sound";

/**
 * Os pedidos que chegaram: quais ainda pedem atenção, o aviso falado e o som,
 * uma vez por lote. `orders` é null enquanto não há lista.
 */
export function useArrivals(
  orders: AdminOrder[] | null,
  seenUpTo: number | null | undefined,
) {
  const [state, setState] = useState<Arrivals | null>(
    () => orders && watch(orders, seenUpTo),
  );
  if (orders && !state) setState(watch(orders, seenUpTo));
  else if (orders && state && state.orders !== orders) {
    setState(receive(state, orders));
  } else if (!orders && state && state.orders.length > 0) {
    setState(forgetOrders(state));
  }

  const batch = state?.batch;
  const announced = useRef<AdminOrder[]>(null);
  useEffect(() => {
    // O efeito também roda quando a moldura volta a aparecer.
    if (!batch?.length || announced.current === batch) return;
    announced.current = batch;
    announce(describeArrivals(batch));
    void playArrival();
  }, [batch]);

  const fresh = (orders ?? [])
    .filter(
      ({ id, status }) => status === "pending" && state?.fresh.includes(id),
    )
    .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));

  /** Sem lista, dispensa todos. */
  const dismissFresh = useCallback((ids?: string[]) => {
    setState((state) => {
      // Nada a tirar: o mesmo estado, para não redesenhar.
      if (!state || (ids && !ids.some((id) => state.fresh.includes(id)))) {
        return state;
      }
      return dismiss(state, ids);
    });
  }, []);

  return { fresh, dismiss: dismissFresh };
}

export function describeArrivals(orders: AdminOrder[]): string {
  if (orders.length > 1) return `${orders.length} pedidos novos`;
  const [{ number, customerName, totalCents }] = orders;
  return `Pedido novo: ${number}, ${customerText(customerName)}, ${formatBRL(totalCents)}`;
}
