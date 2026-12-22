import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { selectionFits } from "@/lib/catalog/selection";
import type { Picture } from "@/types/catalog";
import { demoCatalog } from "./catalog";
import { demoShowcase } from "./showcase";

const { categories, products } = demoCatalog;

const isOnDisk = ({ src }: Picture) =>
  existsSync(join(process.cwd(), "public", src));

const hasNoRepeats = (values: string[]) =>
  new Set(values).size === values.length;

test("cada endereço de categoria e de produto é único", () => {
  expect(hasNoRepeats(categories.map(({ slug }) => slug))).toBe(true);
  expect(hasNoRepeats(products.map(({ slug }) => slug))).toBe(true);
});

test("toda categoria tem produto", () => {
  categories.forEach(({ id }) => {
    expect(products.some(({ categoryId }) => categoryId === id)).toBe(true);
  });
});

describe.each(products)("$name", (product) => {
  test("tem categoria, imagem no disco e preço possível", () => {
    expect(categories.some(({ id }) => id === product.categoryId)).toBe(true);
    expect(product.image && isOnDisk(product.image)).toBe(true);
    expect(product.priceCents).toBeGreaterThan(0);
    expect(Number.isInteger(product.priceCents)).toBe(true);
    if (product.promoPriceCents !== null) {
      expect(product.promoPriceCents).toBeLessThan(product.priceCents);
    }
  });

  test("tem opções sem repetição e com limites que dá para cumprir", () => {
    const options = product.optionGroups.flatMap((group) => group.options);
    expect(hasNoRepeats(options.map(({ id }) => id))).toBe(true);

    product.optionGroups.forEach((group) => {
      const available = group.options.filter(({ isAvailable }) => isAvailable);
      const most = available.reduce((sum, o) => sum + o.maxQuantity, 0);
      expect(group.maxSelect).toBeGreaterThanOrEqual(group.minSelect);
      expect(most).toBeGreaterThanOrEqual(group.minSelect);
    });
  });

  test("se for combo, junta produtos que existem", () => {
    product.comboItems.forEach(({ productId, quantity }) => {
      expect(products.some(({ id }) => id === productId)).toBe(true);
      expect(quantity).toBeGreaterThan(0);
    });
  });
});

test("as opções de demonstração incluem uma escolha obrigatória de verdade", () => {
  const box = products.find(({ slug }) => slug === "caixa-de-brigadeiros")!;
  const flavor = (quantity: number) => [{ optionId: "tradicional", quantity }];

  expect(selectionFits(box.optionGroups, flavor(4))).toBe(true);
  expect(selectionFits(box.optionGroups, flavor(3))).toBe(false);
});

describe.each(demoShowcase)("slide $id", (slide) => {
  test("tem todas as imagens no disco", () => {
    const pictures = [
      slide.image,
      ...slide.ingredients.map(({ image }) => image),
      ...slide.particles,
    ];

    expect(pictures.filter((picture) => !isOnDisk(picture))).toEqual([]);
  });

  test("os botões levam a um produto e a uma categoria que existem", () => {
    const [, productSlug] = slide.primary.href.split("/produto/");
    const [, categorySlug] = slide.secondary!.href.split("?categoria=");

    expect(products.some(({ slug }) => slug === productSlug)).toBe(true);
    expect(categories.some(({ slug }) => slug === categorySlug)).toBe(true);
  });
});
