import { expect, test } from "vitest";
import { toPanelProducts, type PanelProductRow } from "./panel-product-rows";

const row = (changes: Partial<PanelProductRow>): PanelProductRow => ({
  id: "a",
  slug: "a",
  kind: "simple",
  category_id: "c",
  name: "A",
  description: "Prova",
  scene: null,
  image_path: null,
  image_width: null,
  image_height: null,
  price_cents: 100,
  promo_price_cents: null,
  promo_starts_at: null,
  promo_ends_at: null,
  badge: null,
  is_active: true,
  is_available: true,
  is_featured: false,
  is_best_seller: false,
  sort_order: 0,
  created_at: "2026-01-01T00:00:00+00:00",
  product_option_group_links: [],
  combo_items: [],
  items: [],
  featured_slides: [{ count: 0 }],
  ...changes,
});

test("ordena produtos e grupos, nomeia os combos e trata foto e datas sem fim", () => {
  const link = (group_id: string, sort_order: number) => ({
    group_id,
    sort_order,
    created_at: "2026-01-01T00:00:00+00:00",
  });
  const item = (product_id: string, sort_order: number) => ({
    product_id,
    quantity: sort_order + 1,
    sort_order,
    created_at: "2026-01-01T00:00:00+00:00",
  });
  const [first, second] = toPanelProducts(
    [
      row({
        id: "k",
        kind: "combo",
        name: "Combo",
        sort_order: 2,
        items: [item("z", 1), item("a", 0)],
      }),
      row({
        image_path: "produtos/a b.webp",
        image_width: 1,
        image_height: 2,
        promo_price_cents: 50,
        promo_starts_at: "-infinity",
        promo_ends_at: "infinity",
        product_option_group_links: [link("g2", 1), link("g1", 0)],
        combo_items: [{ combo_id: "k" }],
        featured_slides: [{ count: 2 }],
      }),
    ],
    "http://banco",
  );

  expect(first).toMatchObject({
    id: "a",
    photo: {
      path: "produtos/a b.webp",
      width: 1,
      height: 2,
      src: expect.stringContaining("produtos/a%20b.webp"),
    },
    promoStartsAt: null,
    promoEndsAt: null,
    groupIds: ["g1", "g2"],
    comboNames: ["Combo"],
    slideCount: 2,
  });
  expect(first.comboItems).toEqual([]);
  expect(second).toMatchObject({
    id: "k",
    photo: null,
    comboNames: [],
    comboItems: [
      { productId: "a", quantity: 1 },
      { productId: "z", quantity: 2 },
    ],
  });
});
