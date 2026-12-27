"use client";

import { ShoppingBag } from "lucide-react";
import Link from "next/link";
import { useCartCount, useCartLines } from "@/hooks/use-cart";
import { formatBRL } from "@/lib/calculations/money";
import { priceCart } from "@/lib/cart/cart-lines";
import { openCart } from "./open-cart";

/**
 * No celular, o carrinho fica ao alcance do polegar assim que tem algo. Vai por
 * último na página: flutua embaixo da tela e, no fim, pousa sob o rodapé.
 */
export function CartBar() {
  const count = useCartCount();
  const { lines } = useCartLines();
  if (count === 0) return null;

  return (
    <aside
      aria-label="Carrinho"
      className="contents [--bar:calc(4.25rem+max(0.75rem,env(safe-area-inset-bottom)))] lg:hidden"
    >
      {/* O alvo do voo é a moldura parada: o de dentro ainda está subindo. */}
      <div
        data-cart-target
        data-bottom-bar
        className="sticky bottom-0 z-40 h-(--bar) px-3 pt-3"
      >
        <Link
          href="/carrinho"
          prefetch={false}
          onClick={openCart}
          className="flex h-14 animate-rise items-center gap-3 rounded-full bg-primary pr-6 pl-5 font-semibold max-[19rem]:flex-wrap max-[19rem]:content-center max-[19rem]:justify-center max-[19rem]:gap-y-0 max-[19rem]:px-2 max-[19rem]:gap-x-2 max-[19rem]:leading-tight text-primary-foreground shadow-[0_8px_28px_-6px_rgb(42_26_18/0.55)]"
        >
          <ShoppingBag
            className="size-5 max-[19rem]:hidden"
            strokeWidth={1.75}
          />
          Ver carrinho
          <span
            key={count}
            className="grid h-6 min-w-6 animate-pop place-items-center rounded-full bg-primary-foreground px-1.5 text-sm font-bold text-primary tabular-nums"
          >
            {count}
          </span>
          <span className="ml-auto tabular-nums max-[19rem]:ml-0 max-[19rem]:w-full max-[19rem]:text-center">
            {lines && formatBRL(priceCart(lines, 0).totalCents)}
          </span>
        </Link>
      </div>
      {/*
       * O chão em que ela pousa, na cor do rodapé. Vem depois: margem negativa
       * na presa deixaria a barra subir sobre o que está antes.
       */}
      <div className="-mt-(--bar) h-(--bar) bg-[#170b07]" />
    </aside>
  );
}
