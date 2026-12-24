import type { Tables } from "@/types/database";
import type { PanelOptionGroup, PanelProduct } from "@/types/panel";
import { compareText, sortRows, toPicture } from "./shared-rows";

export type PanelOptionGroupRow = Tables<"product_option_groups"> & {
  product_options: Tables<"product_options">[];
};

/** `products` já vem na ordem da lista: é dela que sai quem usa cada grupo. */
export function toPanelOptionGroups(
  rows: PanelOptionGroupRow[],
  products: Pick<PanelProduct, "id" | "name" | "groupIds">[],
  supabaseUrl: string,
): PanelOptionGroup[] {
  // Os grupos não têm ordem própria: vale a de criação.
  const sorted = rows.toSorted((a, b) => compareText(a.created_at, b.created_at));

  return sorted.map((row) => ({
    id: row.id,
    name: row.name,
    kind: row.kind,
    minSelect: row.min_select,
    maxSelect: row.max_select,
    options: sortRows(row.product_options).map((option) => {
      const picture = toPicture("product_options", option, option.id, supabaseUrl);
      return {
        id: option.id,
        name: option.name,
        priceCents: option.price_cents,
        maxQuantity: option.max_quantity,
        isAvailable: option.is_available,
        photo: picture && { ...picture, path: option.image_path! },
      };
    }),
    products: products
      .filter(({ groupIds }) => groupIds.includes(row.id))
      .map(({ id, name }) => ({ id, name })),
  }));
}
