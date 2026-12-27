import { expect, test } from "vitest";
import { demoCatalog } from "@/services/demo/catalog";
import type { Catalog } from "@/types/catalog";
import { storeNav } from "./store-nav";

const { categories, products } = demoCatalog;
const labels = (catalog: Catalog) =>
  storeNav(catalog).links.map(({ label }) => label);
const plain = products.map((product) => ({
  ...product,
  promoPriceCents: null,
  comboItems: [],
}));

test("com promoção e combo, os dois entram no menu", () => {
  expect(labels(demoCatalog)).toEqual([
    "Cardápio",
    "Promoções",
    "Combos",
    "Entrega e horários",
  ]);
});

test("sem promoção nem combo, os dois saem do menu", () => {
  expect(labels({ categories, products: plain })).toEqual([
    "Cardápio",
    "Entrega e horários",
  ]);
});

test("promoção e combo que acabaram não entram no menu", () => {
  const soldOut = products.map((product) => ({
    ...product,
    isAvailable: false,
  }));

  expect(labels({ categories, products: soldOut })).toEqual([
    "Cardápio",
    "Entrega e horários",
  ]);
});

test("o caminho dos combos segue a categoria em que eles estão", () => {
  const combo = products.find(({ comboItems }) => comboItems.length > 0)!;
  const renamed = categories.map((category) =>
    category.id === combo.categoryId
      ? { ...category, slug: "para-a-mesa" }
      : category,
  );

  expect(storeNav({ categories: renamed, products }).links).toContainEqual({
    href: "/cardapio?categoria=para-a-mesa",
    label: "Combos",
  });
});

test("loja sem produto não tem cardápio para convidar", () => {
  expect(storeNav({ categories, products: [] }).hasMenu).toBe(false);
  expect(storeNav(demoCatalog).hasMenu).toBe(true);
});
