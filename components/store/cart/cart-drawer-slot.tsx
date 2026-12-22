"use client";

import dynamic from "next/dynamic";
import { useEffect, useState, useSyncExternalStore } from "react";
import { isCartOpen } from "@/lib/cart/browser-cart";
import { whenIdle } from "@/lib/utils/when-idle";
import type { Fulfillment } from "@/types/restaurant";

const load = () => import("./cart-drawer");
const CartDrawer = dynamic(load, { ssr: false });

/** Lugar da gaveta. Ela só é baixada depois da página, e montada ao abrir. */
export function CartDrawerSlot({ fulfillment }: { fulfillment: Fulfillment }) {
  const isOpen = useSyncExternalStore(
    isCartOpen.subscribe,
    isCartOpen.get,
    () => false,
  );
  const [wasOpened, setWasOpened] = useState(false);
  if (isOpen && !wasOpened) setWasOpened(true);

  useEffect(() => whenIdle(() => void load()), []);

  return wasOpened ? (
    <CartDrawer
      open={isOpen}
      onOpenChange={isCartOpen.set}
      fulfillment={fulfillment}
    />
  ) : null;
}
