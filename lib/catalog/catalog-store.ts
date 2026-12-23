import { removeMissing } from "@/lib/cart/cart";
import { createStore } from "@/lib/utils/store";
import type { Cart } from "@/types/cart";
import type { Catalog } from "@/types/catalog";

/** `checked` é o carrinho para o qual o cardápio de agora foi buscado. */
export type CatalogState =
  | { status: "idle" | "loading" | "failed"; catalog: null; checked: null }
  | { status: "ready"; catalog: Catalog; checked: Cart | null };

export const idleCatalog: CatalogState = {
  status: "idle",
  catalog: null,
  checked: null,
};

/**
 * Falta um item que ainda não dá para dar como fora: o cardápio pode ser mais
 * velho que o carrinho, com um prato novo posto por outra aba.
 */
export function needsCheck(
  cart: Cart,
  catalog: Catalog,
  checked: Cart | null,
): boolean {
  return checked !== cart && removeMissing(cart, catalog.products) !== cart;
}

export function createCatalogStore(
  request: (url: string, init: RequestInit) => Promise<Response>,
) {
  const state = createStore<CatalogState>(() => idleCatalog);

  // O "loading" posto antes da busca é o que barra chamadas simultâneas.
  async function fetchCatalog(
    url: string,
    cache: RequestCache,
    checked: Cart | null,
  ) {
    state.set({ status: "loading", catalog: null, checked: null });
    try {
      const response = await request(url, { cache });
      if (!response.ok) throw new Error(`Cardápio: ${response.status}`);
      const catalog: Catalog = await response.json();
      state.set({ status: "ready", catalog, checked });
    } catch {
      state.set({ status: "failed", catalog: null, checked: null });
    }
  }

  return {
    get: state.get,
    subscribe: state.subscribe,
    /** Uma vez por visita. Depois de falha, é a nova tentativa. */
    async load() {
      const { status } = state.get();
      if (status === "loading" || status === "ready") return;
      // Sem "no-cache", o navegador serviria a cópia velha, com preço velho.
      await fetchCatalog("/api/catalogo", "no-cache", null);
    },
    /** A página pronta pode estar atrasada: confirma no banco o que falta. */
    async check(cart: Cart) {
      const { catalog, checked } = state.get();
      if (!catalog || !needsCheck(cart, catalog, checked)) return;
      await fetchCatalog("/api/catalogo/agora", "no-store", cart);
    },
  };
}
