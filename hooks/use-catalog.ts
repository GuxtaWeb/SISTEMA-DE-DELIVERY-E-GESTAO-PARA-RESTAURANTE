"use client";

import { useEffect, useSyncExternalStore } from "react";
import { createStore } from "@/lib/utils/store";
import type { Catalog } from "@/types/catalog";

type CatalogState =
  | { status: "idle" | "loading" | "failed"; catalog: null }
  | { status: "ready"; catalog: Catalog };

const idle: CatalogState = { status: "idle", catalog: null };
const store = createStore<CatalogState>(() => idle);

async function load() {
  const { status } = store.get();
  if (status === "loading" || status === "ready") return;

  store.set({ status: "loading", catalog: null });
  try {
    const response = await fetch("/api/catalogo");
    if (!response.ok) throw new Error(`Cardápio: ${response.status}`);
    store.set({ status: "ready", catalog: await response.json() });
  } catch {
    store.set({ status: "failed", catalog: null });
  }
}

/**
 * O cardápio no navegador, para o carrinho saber nome e preço. Busca uma vez
 * por visita e só quando alguém precisa.
 */
export function useCatalog(isNeeded: boolean) {
  const state = useSyncExternalStore(store.subscribe, store.get, () => idle);

  useEffect(() => {
    if (isNeeded) void load();
  }, [isNeeded]);

  return { ...state, retry: load };
}
