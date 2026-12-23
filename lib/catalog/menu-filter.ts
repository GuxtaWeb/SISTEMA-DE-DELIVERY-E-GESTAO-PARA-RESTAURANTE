import type { Category, Product } from "@/types/catalog";
import { viewPrice } from "./price-view";
import { matchesSearch, searchText } from "./search";

/** O que a busca e os filtros precisam saber de um produto. */
export type MenuEntry = {
  id: string;
  categorySlug: string;
  /** Texto já preparado por searchText. */
  text: string;
  isAvailable: boolean;
  hasOffer: boolean;
};

type Searchable = Pick<
  Product,
  | "id"
  | "name"
  | "description"
  | "isAvailable"
  | "priceCents"
  | "promoPriceCents"
  | "optionGroups"
>;

export function toMenuEntry(
  product: Searchable,
  category: Pick<Category, "slug" | "name">,
): MenuEntry {
  return {
    id: product.id,
    categorySlug: category.slug,
    text: searchText([product.name, product.description, category.name]),
    isAvailable: product.isAvailable,
    hasOffer: viewPrice(product).originalCents !== null,
  };
}

export type MenuFilters = {
  category: string | null;
  query: string;
  onlyOffers: boolean;
  onlyAvailable: boolean;
};

export const noFilters: MenuFilters = {
  category: null,
  query: "",
  onlyOffers: false,
  onlyAvailable: false,
};

export function filterMenu<Entry extends MenuEntry>(
  entries: Entry[],
  { category, query, onlyOffers, onlyAvailable }: MenuFilters,
): Entry[] {
  return entries.filter(
    (entry) =>
      (!category || entry.categorySlug === category) &&
      (!onlyOffers || entry.hasOffer) &&
      (!onlyAvailable || entry.isAvailable) &&
      matchesSearch(entry.text, query),
  );
}

/** Os filtros ficam no endereço: dá para compartilhar e voltar para eles. */
export function readFilters(
  address: Pick<URLSearchParams, "get">,
  knownCategories: string[],
): MenuFilters {
  const category = address.get("categoria");
  return {
    category: category && knownCategories.includes(category) ? category : null,
    query: address.get("busca") ?? "",
    onlyOffers: address.get("promocoes") === "1",
    onlyAvailable: address.get("disponiveis") === "1",
  };
}

export function writeFilters(filters: MenuFilters): string {
  const address = new URLSearchParams();
  if (filters.category) address.set("categoria", filters.category);
  if (filters.query.trim()) address.set("busca", filters.query);
  if (filters.onlyOffers) address.set("promocoes", "1");
  if (filters.onlyAvailable) address.set("disponiveis", "1");
  return address.toString();
}
