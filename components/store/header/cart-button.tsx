"use client";

import { ShoppingBag } from "lucide-react";
import Link from "next/link";
import { openCart } from "@/components/store/cart/open-cart";
import { buttonVariants } from "@/components/ui/button";
import { useCartCount } from "@/hooks/use-cart";

/** Abre a gaveta. Sem JavaScript, ou em outra aba, leva à página do carrinho. */
export function CartButton() {
  const count = useCartCount();

  return (
    <Link
      href="/carrinho"
      prefetch={false}
      onClick={openCart}
      data-cart-target
      aria-label={
        count === 0
          ? "Abrir o carrinho, vazio"
          : `Abrir o carrinho, ${count} ${count === 1 ? "item" : "itens"}`
      }
      className={buttonVariants({
        variant: "bare",
        size: "icon-lg",
        className: "relative max-[19rem]:w-[max(44px,14vw)]",
      })}
    >
      <ShoppingBag strokeWidth={1.75} />
      {count > 0 && (
        // A chave muda com a conta, e o selo pula de novo.
        <span
          key={count}
          className="absolute top-1 right-0.5 grid h-5 min-w-5 animate-pop place-items-center rounded-full bg-[var(--scene-accent,var(--primary))] px-1 text-xs font-bold text-[var(--scene-accent-ink,var(--primary-foreground))] tabular-nums"
        >
          {count}
        </span>
      )}
    </Link>
  );
}
