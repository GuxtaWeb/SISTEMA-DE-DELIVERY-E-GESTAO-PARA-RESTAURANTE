"use client";

import { use, useLayoutEffect } from "react";
import { useIsBrowser } from "@/hooks/use-is-browser";
import type { PanelOrders } from "@/types/order";
import { useFeed } from "./orders-provider";
import { OrdersScreen } from "./orders-screen";
import { OrdersError, OrdersSkeleton } from "./orders-states";

type Props = {
  /** A primeira leitura do servidor; null quando falhou. Nunca rejeita. */
  initial: Promise<PanelOrders | null>;
};

/** A tela de Pedidos ligada à escuta. Vindo de outra tela, a lista já está aqui. */
export function OrdersPanel({ initial }: Props) {
  const isBrowser = useIsBrowser();
  const { data, isLost } = useFeed();

  if (!isBrowser || isLost) return <OrdersSkeleton />;
  return data ? <OrdersScreen /> : <FirstRead initial={initial} />;
}

function FirstRead({ initial }: Props) {
  const first = use(initial);
  const { seed, refresh } = useFeed();
  // Antes da pintura: a tela entra sem piscar.
  useLayoutEffect(() => {
    if (first) seed(first);
  }, [first, seed]);

  return first ? <OrdersSkeleton /> : <OrdersError onRetry={refresh} />;
}
