import { describe, expect, test } from "vitest";
import { productSchema } from "@/lib/validations/product";
import type { PanelProduct } from "@/types/panel";
import { copyName, inComboText, productFormOf } from "./products";

const product: PanelProduct = {
  id: "0608ed06-e3ef-58c4-8e65-062905329f5c",
  slug: "x-salada",
  kind: "simple",
  categoryId: "0608ed06-e3ef-58c4-8e65-062905329f5c",
  name: "X-Salada",
  description: "Pão e carne",
  sceneId: null,
  photo: { path: "produtos/a.webp", width: 10, height: 20, src: "http://x/a.webp" },
  priceCents: 2000,
  promoPriceCents: 1500,
  promoStartsAt: "2026-12-24T21:00:00+00:00",
  promoEndsAt: null,
  badge: null,
  isActive: true,
  isAvailable: false,
  isFeatured: true,
  isBestSeller: false,
  groupIds: [],
  comboNames: ["Combo"],
  slideCount: 1,
};

test("productFormOf: datas no fuso do restaurante, e o formulário passa no schema", () => {
  const form = productFormOf(product, "America/Sao_Paulo");

  expect(form).toMatchObject({
    promoStartsAt: "2026-12-24T18:00",
    promoEndsAt: "",
    badge: "",
    photo: product.photo,
  });
  expect(productSchema.parse(form)).toEqual(form);
});

test("inComboText no singular e no plural", () => {
  expect(inComboText(["Família"])).toBe(
    "Faz parte do combo Família, por isso não dá para apagar. Tire-o do combo ou apague o combo antes.",
  );
  expect(inComboText(["A", "B", "C"])).toBe(
    "Faz parte dos combos A, B e C, por isso não dá para apagar. Tire-o dos combos ou apague os combos antes.",
  );
});

describe("copyName", () => {
  test("cabe em 60, sem partir emoji", () => {
    expect(copyName("Suco")).toBe("Suco (cópia)");
    expect(copyName("a".repeat(60))).toBe(`${"a".repeat(52)} (cópia)`);
    const emoji = copyName(`a${"🍔".repeat(29)}`);
    expect(emoji.length).toBeLessThanOrEqual(60);
    expect(emoji.isWellFormed()).toBe(true);
  });
});
