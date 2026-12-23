import { describe, expect, test } from "vitest";
import type { OptionGroup, Product } from "@/types/catalog";
import { comboSavingsCents, viewPrice } from "./price-view";

const sizes = (...prices: number[]): OptionGroup => ({
  id: "tamanho",
  kind: "size",
  name: "Tamanho",
  minSelect: 1,
  maxSelect: 1,
  options: prices.map((priceCents, index) => ({
    id: `t${index}`,
    name: `T${index}`,
    priceCents,
    maxQuantity: 1,
    isAvailable: true,
    image: null,
  })),
});

const product = (changes: Partial<Product> = {}): Product => ({
  id: "pizza",
  slug: "pizza",
  categoryId: "pizzas",
  name: "Pizza",
  description: "",
  sceneId: "milho",
  image: null,
  priceCents: 4000,
  promoPriceCents: null,
  badge: null,
  isAvailable: true,
  isFeatured: false,
  isBestSeller: false,
  optionGroups: [],
  comboItems: [],
  ...changes,
});

describe("viewPrice", () => {
  test("preço comum", () => {
    expect(viewPrice(product())).toEqual({
      cents: 4000,
      originalCents: null,
      isFrom: false,
    });
  });

  test("promoção mostra o preço de antes", () => {
    expect(viewPrice(product({ promoPriceCents: 3500 }))).toMatchObject({
      cents: 3500,
      originalCents: 4000,
    });
  });

  test("promoção maior que o preço não é promoção", () => {
    expect(viewPrice(product({ promoPriceCents: 4000 }))).toMatchObject({
      cents: 4000,
      originalCents: null,
    });
  });

  test("tamanhos com preços diferentes viram 'a partir de'", () => {
    const pizza = product({ optionGroups: [sizes(0, 1400)] });
    expect(viewPrice(pizza).isFrom).toBe(true);
  });

  test("tamanhos com o mesmo preço, não", () => {
    const soda = product({ optionGroups: [sizes(0, 0)] });
    expect(viewPrice(soda).isFrom).toBe(false);
  });
});

describe("comboSavingsCents", () => {
  const drink = product({ id: "suco", priceCents: 1000 });
  const combo = product({
    id: "combo",
    priceCents: 5200,
    comboItems: [
      { productId: "pizza", quantity: 1 },
      { productId: "suco", quantity: 2 },
    ],
  });

  test("compara com a soma dos itens separados", () => {
    // 40 + 2 x 10 = 60; o combo custa 52.
    expect(comboSavingsCents(combo, [product(), drink, combo])).toBe(800);
  });

  test("usa o preço que o item custa hoje, com promoção", () => {
    const onSale = product({ promoPriceCents: 3500 });
    expect(comboSavingsCents(combo, [onSale, drink])).toBe(300);
  });

  test("não promete economia que não existe", () => {
    const pricey = { ...combo, priceCents: 7000 };
    expect(comboSavingsCents(pricey, [product(), drink])).toBe(0);
  });

  test("com item que saiu do cardápio, não dá para comparar", () => {
    expect(comboSavingsCents(combo, [product()])).toBe(0);
  });
});
