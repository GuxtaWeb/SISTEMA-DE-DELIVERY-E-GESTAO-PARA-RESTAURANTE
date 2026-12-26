"use client";

import type { ComponentProps } from "react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import type { AdminOrder, OrderStatus } from "@/types/order";

type Props = {
  order: AdminOrder;
  /** A etapa pedida, ou null com a pergunta fechada. */
  to: OrderStatus | null;
  onClose: () => void;
  onConfirm: (to: OrderStatus) => void;
  finalFocus: ComponentProps<typeof ConfirmDialog>["finalFocus"];
};

/** Pergunta antes de seguir com um Pix que ninguém confirmou. Seguir não o marca como pago. */
export function PixWarning({
  order,
  to,
  onClose,
  onConfirm,
  finalFocus,
}: Props) {
  return (
    <ConfirmDialog
      open={to !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title="O Pix deste pedido ainda não foi confirmado"
      cancelLabel="Agora não"
      confirmLabel="Continuar assim mesmo"
      finalFocus={finalFocus}
      onConfirm={() => {
        if (to) onConfirm(to);
      }}
    >
      <p>
        Quer continuar com o pedido {order.number} mesmo assim? O Pix continua a
        receber, até o administrador marcar como
        pago.
      </p>
    </ConfirmDialog>
  );
}
