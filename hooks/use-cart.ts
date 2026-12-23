"use client";

import { useEffect, useMemo, useSyncExternalStore } from "react";
import { cartStore, subscribeToCart } from "@/lib/cart/browser-cart";
import { countItems } from "@/lib/cart/cart";
import { toCartLines } from "@/lib/cart/cart-lines";
import { needsCheck } from "@/lib/catalog/catalog-store";
import type { Cart, CartLine } from "@/types/cart";
import { useCatalog } from "./use-catalog";

/** Null enquanto a página ainda não leu o aparelho: não é carrinho vazio. */
export function useCart(): Cart | null {
  return useSyncExternalStore(subscribeToCart, cartStore.get, () => null);
}

export function useCartCount(): number {
  const cart = useCart();
  return cart ? countItems(cart) : 0;
}

export type CartView =
  | { status: "loading" | "empty" | "failed"; lines: null; retry: () => void }
  | { status: "ready"; lines: CartLine[]; retry: () => void };

/** O carrinho com nome, foto e preço de agora. Busca o cardápio se precisar. */
export function useCartLines(): CartView {
  const cart = useCart();
  const isFilled = cart !== null && cart.length > 0;
  const { status, catalog, checked, check, retry } = useCatalog(isFilled);
  const lines = useMemo(
    () => (cart && catalog ? toCartLines(cart, catalog.products) : null),
    [cart, catalog],
  );
  // Até a conferência, não se sabe se o que falta saiu mesmo do cardápio.
  const isUnchecked =
    cart !== null && catalog !== null && needsCheck(cart, catalog, checked);

  useEffect(() => {
    if (cart) void check(cart);
  }, [cart, catalog, check]);

  if (cart && !isFilled) return { status: "empty", lines: null, retry };
  if (status === "failed") return { status: "failed", lines: null, retry };
  if (!lines || isUnchecked) return { status: "loading", lines: null, retry };
  // Tudo o que havia saiu do cardápio.
  if (lines.length === 0) return { status: "empty", lines: null, retry };
  return { status: "ready", lines, retry };
}
