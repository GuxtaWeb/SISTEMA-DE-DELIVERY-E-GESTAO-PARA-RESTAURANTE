import type { Product } from "@/types/catalog";
import { viewPrice } from "./price-view";

type Candidate = Pick<
  Product,
  | "id"
  | "categoryId"
  | "priceCents"
  | "promoPriceCents"
  | "isAvailable"
  | "optionGroups"
  | "comboItems"
>;

/** O que combina com um prato: o mais em conta de cada outra categoria. */
export function suggestWith<T extends Candidate>(
  product: Pick<Product, "categoryId">,
  products: T[],
  limit: number,
): T[] {
  const cheapestFirst = products
    .filter(
      ({ categoryId, isAvailable, comboItems }) =>
        isAvailable &&
        comboItems.length === 0 &&
        categoryId !== product.categoryId,
    )
    .sort((a, b) => viewPrice(a).cents - viewPrice(b).cents);

  return cheapestFirst
    .filter(
      ({ categoryId }, index) =>
        cheapestFirst.findIndex((other) => other.categoryId === categoryId) ===
        index,
    )
    .slice(0, limit);
}
