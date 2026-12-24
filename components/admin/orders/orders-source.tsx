"use client";

import { createContext, use, type ReactNode } from "react";
import { countPending } from "@/lib/orders/list";
import type { unsavedStore } from "@/lib/orders/unsaved";
import type { AdminOrder } from "@/types/order";
import type { SaveResult } from "@/types/panel";
import type { Operation, OperationMode } from "@/types/restaurant";
import type { ClosedDay } from "./day-picker";
import { useArrivals } from "./use-arrivals";
import { useOrderChanges, type ChangeSenders } from "./use-order-changes";

type Input = ChangeSenders & {
  /** Null enquanto não há lista. */
  orders: AdminOrder[] | null;
  timeZone: string;
  /** Falso mostra o selo de que a tela só confere de tempos em tempos. */
  isLive: boolean;
  /** As leituras estão falhando: o que se vê pode estar velho. */
  isStuck?: boolean;
  /** Até que número este aparelho já tinha visto ao abrir. */
  seenUpTo?: number | null;
  /** Onde fica a mudança ainda sem resposta. */
  unsaved?: typeof unsavedStore;
  /** Escolha do dia dos encerrados; sem ela, vale a lista inteira. */
  day?: ClosedDay;
  /** A entrada venceu com algo digitado: a tela ficou, sem os pedidos. */
  isExpired?: boolean;
  /** Sair da conta. */
  signOut?: () => Promise<void>;
  /** Abre um pedido a partir de outra tela. */
  openOrder?: (order: AdminOrder) => void;
  /** Verdadeiro uma vez, se o pedido foi aberto por `openOrder`. */
  takeFocus?: (number: number) => boolean;
  /** Horários e botão de abrir e fechar. Null: ainda não se sabe. */
  operation?: Operation | null;
  changeMode?: (
    mode: OperationMode,
  ) => Promise<SaveResult<never, OperationMode>>;
};

export type OrdersValue = ReturnType<typeof useOrdersValue>;

const OrdersContext = createContext<OrdersValue | null>(null);

function useOrdersValue({
  orders,
  timeZone,
  isLive,
  isStuck = false,
  seenUpTo,
  unsaved,
  day,
  isExpired = false,
  signOut = async () => {},
  openOrder = () => {},
  takeFocus = () => false,
  operation = null,
  changeMode = async (mode) => ({ ok: true, data: mode }),
  changeStatus,
  changePayment,
}: Input) {
  const arrivals = useArrivals(orders, seenUpTo);
  const changes = useOrderChanges({
    orders,
    unsaved,
    changeStatus,
    changePayment,
  });

  return {
    ...arrivals,
    ...changes,
    orders,
    timeZone,
    isLive,
    isStuck,
    day,
    isExpired,
    signOut,
    openOrder,
    takeFocus,
    operation,
    changeMode,
    pendingCount: orders ? countPending(orders) : 0,
  };
}

/**
 * O que as telas do painel sabem dos pedidos. No painel, quem a alimenta é o
 * `OrdersProvider`; no exemplo e nos testes, dados inventados.
 */
export function OrdersSource({
  children,
  ...input
}: Input & { children?: ReactNode }) {
  return (
    <OrdersContext value={useOrdersValue(input)}>{children}</OrdersContext>
  );
}

/** Null fora do painel montado, como na tela de erro testada sozinha. */
export const useOrdersIfAny = () => use(OrdersContext);

export function useOrders(): OrdersValue {
  const value = use(OrdersContext);
  if (!value) throw new Error("Falta o OrdersSource em volta.");
  return value;
}
