"use client";

import { ShoppingBag } from "lucide-react";
import Link from "next/link";
import { useCartCount, useCartLines } from "@/hooks/use-cart";
import { formatBRL } from "@/lib/calculations/money";
import { priceCart } from "@/lib/cart/cart-lines";
import { openCart } from "./open-cart";

/** No celular, o carrinho fica ao alcance do polegar assim que tem algo. */
export function CartBar() {
  const count = useCartCount();
  const { lines } = useCartLines();
  if (count === 0) return null;

  return (
    <>
      {/* Devolve ao fim da página a altura que a barra cobre. */}
      <div className="h-20 bg-[#170b07] lg:hidden" />
      <div className="fixed inset-x-0 bottom-0 z-40 animate-rise px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden">
        <Link
          href="/carrinho"
          prefetch={false}
          onClick={openCart}
          data-cart-target
          className="flex h-14 items-center gap-3 rounded-full bg-primary pr-6 pl-5 font-semibold text-primary-foreground shadow-[0_8px_28px_-6px_rgb(42_26_18/0.55)]"
        >
          <ShoppingBag className="size-5" strokeWidth={1.75} />
          Ver carrinho
          <span
            key={count}
            className="grid h-6 min-w-6 animate-pop place-items-center rounded-full bg-primary-foreground px-1.5 text-sm font-bold text-primary tabular-nums"
          >
            {count}
          </span>
          <span className="ml-auto tabular-nums">
            {lines && formatBRL(priceCart(lines, 0).totalCents)}
          </span>
        </Link>
      </div>
    </>
  );
}
