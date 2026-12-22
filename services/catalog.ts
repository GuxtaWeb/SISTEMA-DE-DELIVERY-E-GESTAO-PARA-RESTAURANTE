import type { Catalog, Product } from "@/types/catalog";
import { demoCatalog } from "./demo/catalog";

/*
 * Única porta de entrada do cardápio. Hoje devolve o de demonstração; na
 * Fase 3 passa a ler do Supabase, e nenhuma página muda.
 */

export async function getCatalog(): Promise<Catalog> {
  return demoCatalog;
}

export async function getProduct(slug: string): Promise<Product | null> {
  const { products } = await getCatalog();
  return products.find((product) => product.slug === slug) ?? null;
}
