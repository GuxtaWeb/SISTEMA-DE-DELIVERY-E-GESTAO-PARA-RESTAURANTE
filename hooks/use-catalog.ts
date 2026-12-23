"use client";

import { useEffect, useSyncExternalStore } from "react";
import { createCatalogStore, idleCatalog } from "@/lib/catalog/catalog-store";

const store = createCatalogStore((url, init) => fetch(url, init));

export const refreshCatalog = store.refresh;

/**
 * O cardápio no navegador, para o carrinho saber nome e preço. Busca só quando
 * alguém precisa.
 */
export function useCatalog(isNeeded: boolean) {
  const state = useSyncExternalStore(
    store.subscribe,
    store.get,
    () => idleCatalog,
  );

  useEffect(() => {
    if (isNeeded) void store.load();
  }, [isNeeded]);

  return { ...state, check: store.check, retry: store.load };
}
