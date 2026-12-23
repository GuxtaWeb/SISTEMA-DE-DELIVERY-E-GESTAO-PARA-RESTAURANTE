"use client";

import { AlertDialog } from "@base-ui/react/alert-dialog";
import { useRef, useState, type RefObject } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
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
  const keepRef = useRef<HTMLButtonElement>(null);
  const confirmed = useRef(false);

  return (
    <AlertDialog.Root
      open={isOpen}
      onOpenChange={(open) => {
        if (open && isBusy) return;
        if (open) confirmed.current = false;
        setIsOpen(open);
      }}
    >
      <AlertDialog.Trigger
        aria-disabled={isBusy || undefined}
        className={buttonVariants({
          variant: "ghost",
          size: "lg",
          className: "text-destructive aria-disabled:opacity-50",
        })}
      >
        {isSaving ? "Cancelando…" : "Cancelar pedido"}
      </AlertDialog.Trigger>
      <AlertDialog.Portal>
        <AlertDialog.Backdrop className="fixed inset-0 z-50 bg-foreground/55" />
        <AlertDialog.Popup
          initialFocus={keepRef}
          finalFocus={() => (confirmed.current ? afterRef.current : true)}
          className="fixed top-1/2 left-1/2 z-50 max-h-[calc(100dvh-1.5rem)] w-[min(28rem,calc(100vw-1.5rem))] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-lg bg-popover p-5 text-popover-foreground shadow-xl"
        >
          <AlertDialog.Title className="text-xl font-semibold">
            Cancelar o pedido {order.number}?
          </AlertDialog.Title>
          <AlertDialog.Description className="mt-2 text-pretty wrap-anywhere">
            É o pedido de {order.customerName}. A pessoa vê o cancelamento na
            página do pedido. Depois dá para reabrir.
          </AlertDialog.Description>
          {order.paymentStatus === "paid" && (
            <p className="mt-3 rounded-lg bg-accent p-3 font-semibold text-pretty text-accent-foreground">
              Este pedido está pago: combine a devolução.
            </p>
          )}
          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <AlertDialog.Close
              ref={keepRef}
              className={buttonVariants({ variant: "outline", size: "lg" })}
            >
              Manter pedido
            </AlertDialog.Close>
            <Button
              variant="destructive"
              size="lg"
              onClick={() => {
                confirmed.current = true;
                setIsOpen(false);
                onConfirm();
              }}
            >
              Cancelar pedido
            </Button>
          </div>
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
