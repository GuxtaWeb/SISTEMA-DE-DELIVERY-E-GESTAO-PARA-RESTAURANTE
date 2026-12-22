import { createStore } from "@/lib/utils/store";
import type { Cart } from "@/types/cart";
import { parseCart, serializeCart } from "./cart-storage";

/** Onde o carrinho fica guardado. No navegador, é o localStorage. */
export type CartStorage = {
  read: () => string | null;
  write: (text: string) => void;
};

/** O carrinho vive no aparelho do cliente e sobrevive a recarregar a página. */
export function createCartStore(storage: CartStorage) {
  const cart = createStore<Cart>(load);

  function load(): Cart {
    try {
      return parseCart(storage.read());
    } catch {
      // Navegação privada pode bloquear o armazenamento.
      return [];
    }
  }

  return {
    get: cart.get,
    subscribe: cart.subscribe,
    update(change: (cart: Cart) => Cart) {
      const next = change(cart.get());
      try {
        storage.write(serializeCart(next));
      } catch {
        // Sem espaço ou bloqueado: o carrinho segue valendo nesta página.
      }
      cart.set(next);
    },
    /** Outra aba mexeu no carrinho. */
    reload: () => cart.set(load()),
  };
}
