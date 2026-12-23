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
  /** A última gravação falhou: o aparelho está atrás da memória. */
  let isUnsaved = false;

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
        isUnsaved = false;
      } catch {
        isUnsaved = true;
        // Sem espaço ou bloqueado: o carrinho segue valendo nesta página.
      }
      cart.set(next);
    },
    /** Outra aba mexeu no carrinho. */
    reload() {
      isUnsaved = false;
      cart.set(load());
    },
    /**
     * Relê o aparelho e diz se mudou: a aba restaurada pelo navegador não ouviu
     * o que as outras fizeram. Sem leitura confiável, vale a memória.
     */
    sync(): boolean {
      if (isUnsaved) return false;
      try {
        const stored = parseCart(storage.read());
        if (serializeCart(stored) === serializeCart(cart.get())) return false;
        cart.set(stored);
        return true;
      } catch {
        return false;
      }
    },
  };
}
