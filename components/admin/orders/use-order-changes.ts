"use client";

import { unstable_rethrow } from "next/navigation";
import { useCallback, useRef, useState } from "react";
import { UnconfirmedError } from "@/lib/orders/confirm-change";
import { paymentLabel } from "@/lib/orders/payment";
import { statusText } from "@/lib/orders/status";
import { unsavedText, type Unsaved, type unsavedStore } from "@/lib/orders/unsaved";
import { announce } from "@/lib/utils/announce";
import type {
  AdminOrder,
  OrderChange,
  OrderStatus,
  PaymentStatus,
} from "@/types/order";

export type Saving = OrderStatus | "payment";
/** `isElsewhere`: a resposta chegou com outro pedido aberto. */
export type Notice = {
  orderId: string;
  number: number;
  text: string;
  isElsewhere: boolean;
};

export type ChangeSenders = {
  /**
   * A promessa só resolve depois que os pedidos já trazem a mudança. Erro
   * lançado significa que não salvou.
   */
  changeStatus: (
    order: AdminOrder,
    to: OrderStatus,
  ) => Promise<OrderChange<OrderStatus>>;
  /** Mesmo trato de `changeStatus`. */
  changePayment: (
    order: AdminOrder,
    to: PaymentStatus,
  ) => Promise<OrderChange<PaymentStatus>>;
};

type Source = ChangeSenders & {
  orders: AdminOrder[] | null;
  /** Onde fica a mudança ainda sem resposta. */
  unsaved?: typeof unsavedStore;
};

/**
 * As mudanças pedidas e o que não salvou. Mora acima da tela: a resposta pode
 * chegar depois de a pessoa ir para outra.
 */
export function useOrderChanges({
  orders,
  unsaved,
  changeStatus,
  changePayment,
}: Source) {
  const [saving, setSaving] = useState<Record<string, Saving>>({});
  // O que ficou sem resposta antes: lido junto com a primeira lista.
  const [kept, setKept] = useState<Notice[] | null>(
    () => orders && leftovers(orders, unsaved),
  );
  if (kept === null && orders) setKept(leftovers(orders, unsaved));
  const openId = useRef<string | null>(null);
  const inFlight = useRef(new Set<string>());

  /** O pedido aberto na tela de Pedidos; null quando não há, ou fora dela. */
  const setOpenOrder = useCallback(
    (id: string | null) => {
      if (openId.current === id) return;
      openId.current = id;
      // O aviso da barra que some já foi visto.
      setKept((all) => {
        const bar = all?.filter(({ isElsewhere }) => !isElsewhere);
        if (!all || !bar?.length) return all;
        for (const { orderId } of bar) unsaved?.forget(orderId);
        return all.filter(({ isElsewhere }) => isElsewhere);
      });
    },
    [unsaved],
  );

  function dropNotice(id: string) {
    unsaved?.forget(id);
    setKept((all) => all && all.filter(({ orderId }) => orderId !== id));
  }

  async function save<Status>(
    order: AdminOrder,
    saving: Saving,
    intent: Pick<Unsaved, "kind" | "to">,
    send: () => Promise<OrderChange<Status>>,
    text: (status: Status) => string,
  ) {
    const { id, number } = order;
    if (inFlight.current.has(id)) return;

    inFlight.current.add(id);
    // Os avisos de outros pedidos só saem quando a pessoa os dispensa.
    dropNotice(id);
    // Antes de chamar: a página pode cair ou ir à entrada no meio.
    unsaved?.keep({ id, number, ...intent } as Unsaved);
    setSaving((all) => ({ ...all, [id]: saving }));

    const tell = (text: string) => {
      const isElsewhere = openId.current !== id;
      setKept((all) => [
        ...(all ?? []).filter(({ orderId }) => orderId !== id),
        { orderId: id, number, text, isElsewhere },
      ]);
    };

    try {
      const { result, status } = await send();
      unsaved?.forget(id);
      if (result === "ok") {
        announce(`Pedido ${number}: ${text(status)}.`);
      } else if (result === "stale") {
        tell(
          `Outro aparelho já mudou este pedido. Agora está em: ${text(status)}.`,
        );
      } else {
        tell("Essa mudança não é permitida. Nada foi alterado.");
      }
    } catch (error) {
      unstable_rethrow(error);
      const current =
        saving === "payment"
          ? `O pagamento continua: ${paymentLabel(order.paymentStatus)}`
          : `O pedido continua: ${statusText(order.status)}`;
      tell(
        error instanceof UnconfirmedError
          ? "Não deu para confirmar se salvou. Confira quando a conexão voltar."
          : `Não salvou. ${current}. Tente de novo.`,
      );
    } finally {
      inFlight.current.delete(id);
      setSaving((all) => {
        const rest = { ...all };
        delete rest[id];
        return rest;
      });
    }
  }

  const move = (order: AdminOrder, to: OrderStatus) =>
    save(
      order,
      to,
      { kind: "status", to },
      () => changeStatus(order, to),
      statusText,
    );

  function togglePayment(order: AdminOrder) {
    const to = order.paymentStatus === "paid" ? "pending" : "paid";
    return save(
      order,
      "payment",
      { kind: "payment", to },
      () => changePayment(order, to),
      paymentLabel,
    );
  }

  return {
    saving,
    notices: kept ?? [],
    move,
    togglePayment,
    dropNotice,
    setOpenOrder,
  };
}

function leftovers(
  orders: AdminOrder[],
  unsaved: Source["unsaved"],
): Notice[] {
  return (unsaved?.read() ?? []).flatMap((entry) => {
    const { id: orderId, number } = entry;
    const text = unsavedText(
      entry,
      orders.find(({ id }) => id === orderId),
    );
    if (text !== null) return { orderId, number, text, isElsewhere: true };
    unsaved!.forget(orderId);
    return [];
  });
}
