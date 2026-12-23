"use client";

import { X } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Drawer, DrawerClose, DrawerTitle } from "@/components/ui/drawer";
import { useCartLines } from "@/hooks/use-cart";
import type { Fulfillment } from "@/types/restaurant";
import { CartLineList } from "./cart-line-list";
import { CartNotice } from "./cart-notice";
import { CartTotals } from "./cart-totals";
import { CheckoutBar } from "./checkout-bar";
import { MissingItemsNotice } from "./missing-items-notice";
import { useFocusAfterRemoval } from "./use-focus-after-removal";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  fulfillment: Fulfillment;
};

export default function CartDrawer({ open, onOpenChange, fulfillment }: Props) {
  const cart = useCartLines();
  const { status, lines, retry } = cart;
  const frame = useFocusAfterRemoval(cart);
  const close = () => onOpenChange(false);

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <header className="flex h-(--header) shrink-0 items-center justify-between border-b-2 border-foreground pr-2 pl-5 sm:pl-6">
        <DrawerTitle className="font-display text-xl">Seu carrinho</DrawerTitle>
        <DrawerClose
          aria-label="Fechar o carrinho"
          className={buttonVariants({ variant: "ghost", size: "icon-lg" })}
        >
          <X strokeWidth={1.75} />
        </DrawerClose>
      </header>
      <div
        ref={frame}
        tabIndex={-1}
        className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-5 outline-none sm:px-6"
      >
        <MissingItemsNotice />
        {status === "ready" ? (
          <>
            <CartLineList lines={lines} onLeave={close} />
            <div className="mt-auto border-t-2 border-foreground py-5">
              <CartTotals lines={lines} fulfillment={fulfillment} />
            </div>
          </>
        ) : (
          <CartNotice status={status} retry={retry} onLeave={close} />
        )}
      </div>
      {status === "ready" && (
        <footer className="shrink-0 border-t border-foreground/12 bg-card px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6">
          <CheckoutBar
            lines={lines}
            delivery={fulfillment.delivery}
            onLeave={close}
          />
        </footer>
      )}
    </Drawer>
  );
}
