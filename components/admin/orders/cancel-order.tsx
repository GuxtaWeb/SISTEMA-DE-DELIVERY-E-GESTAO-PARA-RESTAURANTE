"use client";

import { useRef, useState, type RefObject } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { customerText } from "@/lib/orders/customer";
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
        {isSaving ? "Cancelando…" : "Cancelar pedido"}
      </Button>
      <ConfirmDialog
        open={isOpen}
        onOpenChange={setIsOpen}
        title={`Cancelar o pedido ${order.number}?`}
        cancelLabel="Manter pedido"
        confirmLabel="Cancelar pedido"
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
          É o pedido de {customerText(order.customerName)}. A pessoa vê o cancelamento na
          página do pedido. Depois dá para reabrir.
        </p>
        {order.paymentStatus === "paid" && (
          <p className="rounded-lg bg-accent p-3 font-semibold text-accent-foreground">
            Este pedido está pago: combine a devolução.
          </p>
        )}
      </ConfirmDialog>
    </>
  );
}
