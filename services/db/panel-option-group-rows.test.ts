import { expect, test } from "vitest";
import { toPanelOptionGroups, type PanelOptionGroupRow } from "./panel-option-group-rows";

const at = (day: number) => `2026-01-0${day}T00:00:00+00:00`;
const option = (id: string, sort_order: number, image: string | null = null) => ({
  id,
  group_id: "g",
  name: id,
  price_cents: 0,
  max_quantity: 1,
  is_available: true,
  image_path: image,
  image_width: image ? 1 : null,
  image_height: image ? 2 : null,
  sort_order,
  created_at: at(1),
});
const group = (id: string, day: number): PanelOptionGroupRow => ({
  id,
  name: id,
  kind: "extra",
  min_select: 0,
  max_select: 1,
  created_at: at(day),
  product_options: [],
});

test("ordena grupos e opções e lista quem usa na ordem da lista", () => {
  const rows = [
    group("novo", 2),
    { ...group("g", 1), product_options: [option("b", 1), option("a", 0, "opcoes/a.webp")] },
  ];
  const products = [
    { id: "2", name: "Dois", groupIds: ["g"] },
    { id: "3", name: "Três", groupIds: [] },
    { id: "1", name: "Um", groupIds: ["g", "novo"] },
  ];

  const [first, second] = toPanelOptionGroups(rows, products, "http://banco");

  expect(first).toMatchObject({
    id: "g",
    options: [
      {
        id: "a",
        photo: { path: "opcoes/a.webp", width: 1, height: 2, src: expect.stringContaining("a.webp") },
      },
      { id: "b", photo: null },
    ],
    products: [
      { id: "2", name: "Dois" },
      { id: "1", name: "Um" },
    ],
  });
  expect(second.id).toBe("novo");
});
