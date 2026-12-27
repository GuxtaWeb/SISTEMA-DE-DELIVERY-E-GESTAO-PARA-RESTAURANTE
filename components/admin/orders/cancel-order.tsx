"use client";

import { useRef, useState, type RefObject } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { formatBRL } from "@/lib/calculations/money";
import { customerText } from "@/lib/orders/customer";
import { isRefund } from "@/lib/orders/status";
import type { AdminOrder } from "@/types/order";

type Props = {
  order: AdminOrder;
  isSaving: boolean;
  isBusy: boolean;
  /** Para onde o foco vai depois de confirmar: este botão some. */
  afterRef: RefObject<HTMLElement | null>;
  onConfirm: () => void;
};

export function CancelOrder({
  order,
  isSaving,
  isBusy,
  afterRef,
  onConfirm,
}: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const confirmed = useRef(false);
  const isCompleted = order.status === "completed";
  const refunds = isRefund(order);
  const label = refunds ? "Cancelar e reembolsar" : "Cancelar pedido";

  return (
    <>
      <Button
        ref={triggerRef}
        variant="ghost"
        size="lg"
        className="text-destructive aria-disabled:opacity-50"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-disabled={isBusy || undefined}
        onClick={() => {
          if (isBusy) return;
          confirmed.current = false;
          setIsOpen(true);
        }}
      >
        {isSaving ? "Cancelando…" : label}
      </Button>
      <ConfirmDialog
        open={isOpen}
        onOpenChange={setIsOpen}
        title={
          refunds
            ? `Cancelar e reembolsar o pedido ${order.number}?`
            : `Cancelar o pedido ${order.number}?`
        }
        cancelLabel="Manter pedido"
        confirmLabel={label}
        isDestructive
        finalFocus={() =>
          confirmed.current ? afterRef.current : triggerRef.current
        }
        onConfirm={() => {
          confirmed.current = true;
          setIsOpen(false);
          onConfirm();
        }}
      >
        <p>
          É o pedido de {customerText(order.customerName)}. A pessoa vê o
          cancelamento na página do pedido.{" "}
          {order.customerName === null
            ? "Depois não dá para reabrir."
            : "Depois dá para reabrir."}
        </p>
        {isCompleted && (
          <p>
            O valor sai das vendas do dia em que o pedido foi concluído, e o
            pedido passa a contar nos cancelados de hoje.
          </p>
        )}
        {order.paymentStatus === "paid" && (
          <p className="rounded-lg bg-accent p-3 font-semibold text-accent-foreground">
            {refunds
              ? `O sistema não devolve dinheiro. Devolva ${formatBRL(order.totalCents)} à pessoa pelo banco ou em mãos.`
              : "Este pedido está pago: combine a devolução."}
          </p>
        )}
      </ConfirmDialog>
    </>
  );
}
