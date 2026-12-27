import { expect, test } from "vitest";
import { demoCatalog } from "@/services/demo/catalog";
import { demoRestaurant } from "@/services/demo/restaurant";
import type { Catalog } from "@/types/catalog";
import { plainNav, storeNav } from "./store-nav";

const { categories, products } = demoCatalog;
const labels = (catalog: Catalog) =>
  storeNav(catalog, demoRestaurant).links.map(({ label }) => label);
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

  expect(storeNav({ categories: renamed, products }, demoRestaurant).links).toContainEqual({
    href: "/cardapio?categoria=para-a-mesa",
    label: "Combos",
  });
});

test("loja sem produto não tem cardápio para convidar", () => {
  expect(
    storeNav({ categories, products: [] }, demoRestaurant).hasMenu,
  ).toBe(false);
  expect(storeNav(demoCatalog, demoRestaurant).hasMenu).toBe(true);
});

test("sem região ativa, o menu não anuncia entrega", () => {
  const delivery = { ...demoRestaurant.delivery, zones: [] };
  const visit = (acceptsPickup: boolean) =>
    storeNav(demoCatalog, { delivery, acceptsPickup }).links.at(-1)?.label;

  expect(visit(true)).toBe("Retirada e horários");
  expect(visit(false)).toBe("Horários");
});

test("sem o cardápio, o menu ainda diz se a loja entrega", () => {
  const label = (nav = plainNav()) => nav.links.at(-1)?.label;

  expect(label(plainNav(demoRestaurant))).toBe("Entrega e horários");
  expect(label()).toBe("Horários");
});
