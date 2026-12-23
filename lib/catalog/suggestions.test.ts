import { expect, test } from "vitest";
import { suggestWith } from "./suggestions";

const product = (id: string, categoryId: string, priceCents: number) => ({
  id,
  categoryId,
  priceCents,
  promoPriceCents: null as number | null,
  isAvailable: true,
  optionGroups: [],
  comboItems: [] as { productId: string; quantity: number }[],
});

const burger = product("burger", "lanches", 3490);
const fries = product("batata", "petiscos", 1690);
const pizza = product("pizza", "petiscos", 4490);
const juice = product("suco", "bebidas", 1190);
const cake = product("bolo", "doces", 1490);
const combo = {
  ...product("combo", "combos", 900),
  comboItems: [{ productId: "burger", quantity: 1 }],
};
const menu = [burger, pizza, fries, cake, juice, combo];
const ids = (products: { id: string }[]) => products.map(({ id }) => id);

test("sugere o mais barato de cada outra categoria, do menor para o maior", () => {
  expect(ids(suggestWith(burger, menu, 4))).toEqual(["suco", "bolo", "batata"]);
});

test("respeita o limite", () => {
  expect(ids(suggestWith(burger, menu, 2))).toEqual(["suco", "bolo"]);
});

test("não sugere o que acabou e usa o preço promocional", () => {
  const soldOut = { ...juice, isAvailable: false };
  const onSale = { ...pizza, promoPriceCents: 990 };
  expect(
    ids(suggestWith(burger, [burger, soldOut, onSale, fries, cake], 4)),
  ).toEqual(["pizza", "bolo"]);
});
