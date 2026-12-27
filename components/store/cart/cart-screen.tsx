"use client";

import Link from "next/link";
import { PaperEdge } from "@/components/store/paper-edge";
import { buttonVariants } from "@/components/ui/button";
import { useCartLines } from "@/hooks/use-cart";
import type { Fulfillment } from "@/types/restaurant";
import { CartLineList } from "./cart-line-list";
import { CartNotice } from "./cart-notice";
import { CartTotals } from "./cart-totals";
import { CheckoutBar } from "./checkout-bar";
import { MissingItemsNotice } from "./missing-items-notice";
import { useFocusAfterRemoval } from "./use-focus-after-removal";

/** O carrinho em página inteira, com as mesmas peças da gaveta. */
export function CartScreen({ fulfillment }: { fulfillment: Fulfillment }) {
  const cart = useCartLines();
  const { status, lines, retry } = cart;
  const frame = useFocusAfterRemoval(cart);

  return (
    <div ref={frame} tabIndex={-1} className="outline-none">
      {/* Fora da troca abaixo: o aviso continua quando o carrinho esvazia. */}
      <MissingItemsNotice />
      {status !== "ready" ? (
        <div className="grid min-h-[60svh] grid-cols-[minmax(0,1fr)] pb-16">
          <CartNotice status={status} retry={retry} />
        </div>
      ) : (
        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_25rem] lg:items-start lg:gap-x-10">
          <div>
            <h2 className="sr-only">Itens</h2>
            <CartLineList lines={lines} />
            <Link
              href="/cardapio"
              className={buttonVariants({
                variant: "outline",
                size: "lg",
                className: "mt-2 mb-10 max-[19rem]:px-4",
              })}
            >
              Escolher mais
            </Link>
          </div>
          {/* No celular, só o total e o botão ficam presos embaixo da tela. */}
          <div className="contents lg:sticky lg:top-8 lg:block">
            <div className="-mx-5 sm:-mx-8 lg:mx-0">
              <PaperEdge side="top" className="text-muted" />
              <div className="bg-muted px-5 py-5 sm:px-8 lg:px-7">
                <CartTotals lines={lines} fulfillment={fulfillment} />
              </div>
            </div>
            {/* Com a letra em 200%, presa ela taparia metade da tela. */}
            <div
              data-bottom-bar
              className="sticky bottom-0 z-10 max-[19rem]:static -mx-5 border-t-2 border-foreground bg-muted px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:-mx-8 sm:px-8 lg:static lg:mx-0 lg:border-0 lg:px-7 lg:pt-0"
            >
              <div className="lg:border-t-2 lg:border-foreground lg:pt-4">
                <CheckoutBar lines={lines} fulfillment={fulfillment} />
              </div>
            </div>
            <div className="hidden lg:block">
              <PaperEdge side="bottom" className="text-muted" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
