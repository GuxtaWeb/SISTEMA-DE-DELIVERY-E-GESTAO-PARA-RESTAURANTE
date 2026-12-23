import type { Catalog, Product } from "@/types/catalog";
import { loadCatalog, readCatalog } from "./db/catalog";
import { demoCatalog } from "./demo/catalog";
import { getSource } from "./source";

/*
 * Única porta de entrada do cardápio: o do banco, ou o de demonstração quando
 * a loja ainda não tem um.
 */

export async function getCatalog(): Promise<Catalog> {
  const source = getSource();
  return source ? readCatalog(source) : demoCatalog;
}

/** Lido na hora, sem cache: para conferir antes de mexer no carrinho. */
export async function getCatalogNow(): Promise<Catalog> {
  const source = getSource();
  return source ? (await loadCatalog(source)).catalog : demoCatalog;
}

export async function getProduct(slug: string): Promise<Product | null> {
  const { products } = await getCatalog();
  return products.find((product) => product.slug === slug) ?? null;
}
