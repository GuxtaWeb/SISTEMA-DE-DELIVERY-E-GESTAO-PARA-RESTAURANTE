import type { CartItem } from "@/types/cart";
import { announce } from "@/lib/utils/announce";
import { cartStore } from "./browser-cart";
import { addItem } from "./cart";

/**
 * Guarda o item e depois comemora: conta para o leitor de tela e manda o prato
 * voando até o carrinho. `near` é qualquer elemento dentro do card.
 */
export function addToCart(item: CartItem, name: string, near: Element) {
  cartStore.update((cart) => addItem(cart, item));
  announce(`${name} entrou no carrinho`);

  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const dish = near
    .closest("[data-product]")
    ?.querySelector<HTMLImageElement>("[data-dish] img");
  if (dish) {
    void import("@/components/animations/fly-to-cart").then(({ flyToCart }) =>
      flyToCart(dish),
    );
  }
}
