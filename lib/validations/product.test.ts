import { describe, expect, test } from "vitest";
import { productSchema, type ProductForm } from "./product";

const form = (changes: Partial<ProductForm> = {}): ProductForm => ({
  name: "X-Salada",
  description: "Pão, carne e salada",
  categoryId: "0608ed06-e3ef-58c4-8e65-062905329f5c",
  photo: null,
  priceCents: 2000,
  promoPriceCents: null,
  promoStartsAt: "",
  promoEndsAt: "",
  badge: "",
  sceneId: null,
  isActive: true,
  isAvailable: true,
  isFeatured: false,
  isBestSeller: false,
  groupIds: [],
  ...changes,
});

/** O primeiro erro, como `savePanel` o lê. */
function refusal(changes: object) {
  const result = productSchema.safeParse({ ...form(), ...changes });
  const issue = result.error?.issues[0];
  return issue && [issue.path[0], issue.message];
}

const MONEY = "Escreva um valor, como 12,50";

describe("productSchema", () => {
  test("limpa os textos e descarta o que não é do formulário", () => {
    const input = { ...form({ name: "  X\nTudo ", badge: "  " }), kind: "combo", accepts: 1 };
    expect(productSchema.parse(input)).toEqual(form({ name: "X Tudo" }));
  });

  test.each([
    ["name", "", "Dê um nome ao produto"],
    ["name", "a".repeat(61), "Use um nome com até 60 letras"],
    ["description", " ", "Escreva uma descrição"],
    ["description", "a".repeat(301), "Use uma descrição com até 300 letras"],
    ["categoryId", "", "Escolha a categoria"],
    ["priceCents", Number.NaN, MONEY],
    ["priceCents", null, MONEY],
    ["priceCents", 0, MONEY],
    ["priceCents", 10_000_000, "Use um valor de até R$ 99.999,99"],
    ["promoPriceCents", Number.NaN, MONEY],
    ["badge", "a".repeat(25), "Use uma etiqueta com até 24 letras"],
    ["sceneId", "neve", "Escolha o visual"],
  ])("%s %j", (field, value, message) => {
    expect(refusal({ [field]: value })).toEqual([field, message]);
  });

  test("grupos repetidos ou demais", () => {
    const id = form().categoryId;
    expect(refusal({ groupIds: [id, id] })?.[0]).toBe("groupIds");
    const many = Array.from({ length: 21 }, () => crypto.randomUUID());
    expect(refusal({ groupIds: many })?.[0]).toBe("groupIds");
  });

  test("promocional precisa ser menor que o preço", () => {
    const message = "O preço promocional precisa ser menor que o preço";
    for (const promoPriceCents of [2000, 2001]) {
      expect(refusal({ promoPriceCents })).toEqual(["promoPriceCents", message]);
    }
    expect(refusal({ promoPriceCents: 1999 })).toBeUndefined();
  });

  test("datas da promoção", () => {
    const promo = { promoPriceCents: 100, promoStartsAt: "2026-12-24T18:00" };
    for (const promoEndsAt of ["2026-12-24T18:00", "2026-12-23T18:00"]) {
      expect(refusal({ ...promo, promoEndsAt })?.[0]).toBe("promoEndsAt");
    }
    expect(refusal({ ...promo, promoEndsAt: "2026-12-24T18:01" })).toBeUndefined();
    expect(refusal({ ...promo, promoStartsAt: "2026-02-31T10:00" })?.[0]).toBe("promoStartsAt");
    expect(refusal({ ...promo, promoEndsAt: "ontem" })?.[0]).toBe("promoEndsAt");
  });

  test("sem promocional as datas não contam", () => {
    expect(refusal({ promoStartsAt: "lixo", promoEndsAt: "2000-01-01T00:00" })).toBeUndefined();
  });
});
