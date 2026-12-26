import { expect, test } from "vitest";
import { toPanelSlides, type PanelSlideRow } from "./panel-slide-rows";

const row = (changes: Partial<PanelSlideRow>): PanelSlideRow => ({
  id: "a",
  scene: "brasa",
  eyebrow: "Da casa",
  title: ["A"],
  description: "Prova",
  image_path: null,
  image_width: null,
  image_height: null,
  sort_order: 0,
  is_active: true,
  product_id: null,
  category_id: null,
  primary_label: "Ver",
  secondary_label: null,
  ingredients: [],
  particles: [],
  created_at: "2026-01-01T00:00:00+00:00",
  ...changes,
});

test("ordena os slides e leva as fotos com os ajustes", () => {
  const piece = { path: "banner/a b.webp", width: 1, height: 2 };
  const [first, second] = toPanelSlides(
    [
      row({ id: "b", sort_order: 1 }),
      row({
        image_path: "banner/p.webp",
        image_width: 3,
        image_height: 4,
        ingredients: [{ ...piece, scale: 1.2 }],
        particles: [piece],
      }),
    ],
    "http://banco",
  );

  const src = expect.stringContaining("banner/a%20b.webp");
  expect(first).toMatchObject({
    id: "a",
    photo: { path: "banner/p.webp", width: 3, height: 4 },
    ingredients: [{ photo: { ...piece, src }, scale: 1.2, rotation: null }],
    particles: [{ ...piece, src }],
  });
  expect(second).toMatchObject({ id: "b", photo: null, ingredients: [], particles: [] });
});
