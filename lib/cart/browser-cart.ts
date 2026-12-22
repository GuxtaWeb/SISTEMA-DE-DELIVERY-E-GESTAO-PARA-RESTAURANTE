import { createStore } from "@/lib/utils/store";
import { createCartStore } from "./cart-store";

/*
 * O carrinho e a gaveta desta aba do navegador. Só para Client Components:
 * no servidor, use os retornos vazios de hooks/use-cart.ts.
 */

const KEY = "carrinho";
const CEP_KEY = "cep";

export const cartStore = createCartStore({
  read: () => localStorage.getItem(KEY),
  write: (text) => localStorage.setItem(KEY, text),
});

export const isCartOpen = createStore(() => false);

/** O CEP já informado: a taxa aparece no carrinho e vem pronta no checkout. */
export const savedCep = createStore(() => {
  try {
    return localStorage.getItem(CEP_KEY) ?? "";
  } catch {
    return "";
  }
});

export function saveCep(cep: string) {
  savedCep.set(cep);
  try {
    localStorage.setItem(CEP_KEY, cep);
  } catch {
    // Navegação privada pode bloquear o armazenamento.
  }
}

let isWatchingTabs = false;

/** Assina o carrinho e, da primeira vez, passa a ouvir as outras abas. */
export function subscribeToCart(listener: () => void): () => void {
  if (!isWatchingTabs) {
    isWatchingTabs = true;
    window.addEventListener("storage", ({ key }) => {
      // Null é "limpou tudo".
      if (key === KEY || key === null) cartStore.reload();
    });
  }
  return cartStore.subscribe(listener);
}
