import { describe, expect, test } from "vitest";
import { productSchema } from "@/lib/validations/product";
import type { PanelProduct } from "@/types/panel";
import { sceneIds } from "@/lib/scenes/scenes";
import {
  copyName,
  foundText,
  groupByCategory,
  inComboText,
  previewLabel,
  previewProduct,
  productFormOf,
  productSlidesGoneText,
  promoNote,
  promoState,
  promoSummary,
} from "./products";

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
  comboItems: [],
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

const promo = {
  ...product,
  promoStartsAt: "2026-12-24T21:00:00+00:00",
  promoEndsAt: "2026-12-26T21:00:00+00:00",
};
const ZONE = "America/Sao_Paulo";

test("promoState: começa no início, inclusive, e acaba no fim, exclusive", () => {
  const at = (iso: string) => promoState(promo, new Date(iso));

  expect(at("2026-12-24T20:59:00Z")).toBe("upcoming");
  expect(at("2026-12-24T21:00:00Z")).toBe("running");
  expect(at("2026-12-26T21:00:00Z")).toBe("ended");
  expect(promoState({ ...promo, promoPriceCents: null }, new Date())).toBe(
    "none",
  );
  expect(
    promoState(
      { ...promo, promoStartsAt: null, promoEndsAt: null },
      new Date(),
    ),
  ).toBe("running");
});

test("promoNote: datas no fuso do restaurante, só fora do período", () => {
  const note = (iso: string) => promoNote(promo, new Date(iso), ZONE);

  expect(note("2026-12-20T12:00:00Z")).toBe("Promoção começa em 24/12, 18:00");
  expect(note("2026-12-25T12:00:00Z")).toBeNull();
  expect(note("2027-01-02T12:00:00Z")).toBe(
    "Promoção terminou em 26/12/2026, 18:00",
  );
});

test("groupByCategory: ordem das categorias, sem as vazias, com busca", () => {
  const category = (id: string, name: string) => ({
    id,
    slug: id,
    name,
    description: "",
    sceneId: sceneIds[0],
    isActive: true,
    productCount: 0,
    slideCount: 0,
  });
  const categories = [
    category("b", "Bebidas"),
    category("v", "Vazia"),
    category("l", "Lanches"),
  ];
  const products = [
    { ...product, id: "1", name: "X-Salada", categoryId: "l" },
    { ...product, id: "2", name: "Água", categoryId: "b" },
  ];
  const ids = (query?: string) =>
    groupByCategory(categories, products, query).map(
      ({ category }) => category.id,
    );

  expect(ids()).toEqual(["b", "l"]);
  expect(ids("agua")).toEqual(["b"]);
  expect(ids("lanch")).toEqual(["l"]);
  expect(ids("pizza")).toEqual([]);
});

test("foundText", () => {
  expect(foundText(0)).toBe("Nenhum produto encontrado");
  expect(foundText(1)).toBe("1 produto encontrado");
  expect(foundText(2)).toBe("2 produtos encontrados");
});

test("productSlidesGoneText: nada, singular e plural", () => {
  expect(productSlidesGoneText(0)).toBeNull();
  expect(productSlidesGoneText(1)).toBe(
    "1 slide do banner que leva a ele perde o destino.",
  );
  expect(productSlidesGoneText(3)).toBe(
    "3 slides do banner que levam a ele perdem o destino.",
  );
});

test("promoSummary: diz o que vai acontecer", () => {
  const NOW = "2026-12-24T12:00";
  const say = (starts: string, ends: string) => promoSummary(starts, ends, NOW);
  const [past, soon, later] = [
    "2026-12-20T10:00",
    "2026-12-24T18:00",
    "2026-12-26T23:00",
  ];

  expect(say("", "")).toBe("Vale agora, sem data para acabar");
  expect(say(past, "")).toBe("Vale agora, sem data para acabar");
  expect(say("", later)).toBe("Vale agora, até 26/12, 23:00");
  expect(say(soon, later)).toBe("Vale de 24/12, 18:00 a 26/12, 23:00");
  expect(say(soon, "")).toBe(
    "Vale a partir de 24/12, 18:00, sem data para acabar",
  );
  expect(say("", past)).toBe(
    "Já terminou em 20/12, 10:00: os clientes veem o preço normal.",
  );
  expect(say(later, soon)).toBeNull();
});

const draft = {
  ...productFormOf({ ...product, promoStartsAt: null }, ZONE),
  hasPromo: true,
};
const context = {
  categories: [],
  groups: [],
  nowLocal: "2026-12-24T12:00",
};

test("previewProduct: vazio ganha exemplo e preço inválido não quebra", () => {
  const empty = previewProduct(
    {
      ...draft,
      name: " ",
      description: "",
      photo: null,
      priceCents: Number.NaN,
    },
    context,
  );

  expect(empty).toMatchObject({
    name: "Nome do produto",
    image: null,
    priceCents: 0,
    promoPriceCents: null,
    sceneId: sceneIds[0],
  });
});

test("previewProduct: promoção só quando vale agora, e tamanhos viram 'a partir de'", () => {
  const promo = (changes: object) =>
    previewProduct({ ...draft, ...changes }, context).promoPriceCents;

  expect(promo({})).toBe(1500);
  expect(promo({ hasPromo: false })).toBeNull();
  expect(promo({ promoStartsAt: "2026-12-25T00:00" })).toBeNull();
  expect(promo({ promoEndsAt: "2026-12-24T12:00" })).toBeNull();
  expect(promo({ promoPriceCents: 2000 })).toBeNull();

  const size = (id: string, priceCents: number) => ({
    id,
    name: id,
    priceCents,
    maxQuantity: 1,
    isAvailable: true,
    photo: null,
  });
  const group = {
    id: "g",
    name: "Tamanho",
    kind: "size" as const,
    minSelect: 1,
    maxSelect: 1,
    options: [size("P", 0), size("G", 500)],
    products: [],
  };
  const withSizes = previewProduct(
    { ...draft, groupIds: ["g", "sumiu"], isAvailable: false },
    { ...context, groups: [group] },
  );

  expect(withSizes.optionGroups).toHaveLength(1);
  expect(previewLabel(withSizes).replace(/\s/g, " ")).toBe(
    "Prévia na loja: X-Salada, a partir de de R$ 20,00 por R$ 15,00, esgotado hoje",
  );
});
