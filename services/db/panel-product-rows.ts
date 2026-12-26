import type { Tables } from "@/types/database";
import type { PanelProduct } from "@/types/panel";
import { sortRows, toPicture } from "./shared-rows";

export type PanelProductRow = Tables<"products"> & {
  product_option_group_links: {
    group_id: string;
    sort_order: number;
    created_at: string;
  }[];
  /** As linhas em que o produto é item de um combo. */
  combo_items: { combo_id: string }[];
  featured_slides: { count: number }[];
  /** As linhas em que o produto é o combo. */
  items: {
    product_id: string;
    quantity: number;
    sort_order: number;
    created_at: string;
  }[];
};

/** O Postgres tem data sem fim; a tela trata como sem data. */
const instant = (value: string | null) =>
  value === "infinity" || value === "-infinity" ? null : value;

/** Todas as linhas de `products`: o nome dos combos sai da própria lista. */
export function toPanelProducts(
  rows: PanelProductRow[],
  supabaseUrl: string,
): PanelProduct[] {
  const sorted = sortRows(rows);

  return sorted.map((row) => {
    const picture = toPicture("products", row, row.id, supabaseUrl);
    const combos = new Set(row.combo_items.map(({ combo_id }) => combo_id));

    return {
      id: row.id,
      slug: row.slug,
      kind: row.kind,
      categoryId: row.category_id,
      name: row.name,
      description: row.description,
      sceneId: row.scene,
      photo: picture && { ...picture, path: row.image_path! },
      priceCents: row.price_cents,
      promoPriceCents: row.promo_price_cents,
      promoStartsAt: instant(row.promo_starts_at),
      promoEndsAt: instant(row.promo_ends_at),
      badge: row.badge,
      isActive: row.is_active,
      isAvailable: row.is_available,
      isFeatured: row.is_featured,
      isBestSeller: row.is_best_seller,
      groupIds: sortRows(row.product_option_group_links).map(
        ({ group_id }) => group_id,
      ),
      comboItems: sortRows(row.items).map(({ product_id, quantity }) => ({
        productId: product_id,
        quantity,
      })),
      comboNames: sorted
        .filter(({ id }) => combos.has(id))
        .map(({ name }) => name),
      slideCount: row.featured_slides[0].count,
    };
  });
}
