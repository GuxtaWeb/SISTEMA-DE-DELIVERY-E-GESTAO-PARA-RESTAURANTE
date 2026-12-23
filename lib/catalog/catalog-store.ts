import { removeMissing } from "@/lib/cart/cart";
import { toCartLines } from "@/lib/cart/cart-lines";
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

/** O cardápio velho também erra opção nova e prato que voltou. */
function hasProblem(cart: Cart, catalog: Catalog): boolean {
  return toCartLines(cart, catalog.products).some(({ problem }) => problem);
}

export function createCatalogStore(
  request: (url: string, init: RequestInit) => Promise<Response>,
) {
  const state = createStore<CatalogState>(() => idleCatalog);
  let checking: Cart | null = null;
  /** O carrinho que mudou durante a conferência. */
  let waiting: Cart | null = null;

  /** Null é falha. */
  async function fetchCatalog(
    url: string,
    cache: RequestCache,
  ): Promise<Catalog | null> {
    try {
      const response = await request(url, { cache });
      return response.ok ? await response.json() : null;
    } catch {
      return null;
    }
  }

  function finish(catalog: Catalog | null, checked: Cart | null) {
    state.set(
      catalog
        ? { status: "ready", catalog, checked }
        : { status: "failed", catalog: null, checked: null },
    );
  }

  /** A página pronta pode estar atrasada: confirma no banco o que destoa. */
  async function check(cart: Cart): Promise<void> {
    if (checking) {
      if (cart !== checking) waiting = cart;
      return;
    }
    const { catalog, checked } = state.get();
    if (!catalog || checked === cart) return;
    const isMissing = needsCheck(cart, catalog, checked);
    if (!isMissing && !hasProblem(cart, catalog)) return;

    checking = cart;
    const current = await fetchCatalog("/api/catalogo/agora", "no-store");
    checking = null;
    // Sem resposta, prato conhecido segue com o que já se sabia dele.
    if (current || isMissing) finish(current, cart);

    const next = waiting;
    waiting = null;
    if (next) await check(next);
  }

  return {
    get: state.get,
    subscribe: state.subscribe,
    check,
    /** O banco recusou algo do carrinho: busca o cardápio de agora. */
    async refresh(cart: Cart) {
      const current = await fetchCatalog("/api/catalogo/agora", "no-store");
      if (current) finish(current, cart);
    },
    /** Uma vez por visita. Depois de falha, é a nova tentativa. */
    async load() {
      const { status } = state.get();
      if (status === "loading" || status === "ready") return;
      state.set({ status: "loading", catalog: null, checked: null });
      // Sem "no-cache", o navegador serviria a cópia velha, com preço velho.
      finish(await fetchCatalog("/api/catalogo", "no-cache"), null);
    },
  };
}
