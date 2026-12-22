import type { MouseEvent } from "react";
import { isCartOpen } from "@/lib/cart/browser-cart";

/**
 * Clique em um link para /carrinho: abre a gaveta sem sair da página. Quem
 * pediu outra aba, ou já está no carrinho, segue o link normalmente.
 */
export function openCart(event: MouseEvent) {
  const wantsNewTab = event.ctrlKey || event.metaKey || event.shiftKey;
  if (wantsNewTab || window.location.pathname === "/carrinho") return;
  event.preventDefault();
  isCartOpen.set(true);
}
