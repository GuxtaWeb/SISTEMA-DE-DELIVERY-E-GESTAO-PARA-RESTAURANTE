"use client";

import { Drawer as Primitive } from "@base-ui/react/drawer";
import type { ReactNode } from "react";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
};

/** Gaveta da direita. Fecha com Esc, tocando fora ou arrastando para o lado. */
export function Drawer({ open, onOpenChange, children }: Props) {
  return (
    <Primitive.Root
      open={open}
      onOpenChange={onOpenChange}
      swipeDirection="right"
    >
      <Primitive.Portal>
        <Primitive.Backdrop className="fixed inset-0 z-50 bg-[#1c0a04] opacity-[calc(0.62*(1-var(--drawer-swipe-progress)))] transition-opacity duration-360 ease-settle data-ending-style:opacity-0 data-ending-style:duration-240 data-starting-style:opacity-0 data-swiping:duration-0" />
        <Primitive.Viewport className="fixed inset-0 z-50 flex justify-end">
          <Primitive.Popup className="relative h-full w-full max-w-[28.5rem] [transform:translateX(var(--drawer-swipe-movement-x))] bg-background text-foreground transition-transform duration-360 ease-settle outline-none forced-colors:border-l data-ending-style:[transform:translateX(calc(100%+1rem))] data-ending-style:duration-[calc(var(--drawer-swipe-strength)*300ms)] data-starting-style:[transform:translateX(calc(100%+1rem))] data-swiping:select-none motion-reduce:transition-none">
            <Primitive.Content className="flex h-full flex-col">
              {children}
            </Primitive.Content>
          </Primitive.Popup>
        </Primitive.Viewport>
      </Primitive.Portal>
    </Primitive.Root>
  );
}

export const DrawerTitle = Primitive.Title;
export const DrawerClose = Primitive.Close;
