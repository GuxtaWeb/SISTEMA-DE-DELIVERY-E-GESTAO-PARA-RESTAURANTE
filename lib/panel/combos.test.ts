import { describe, expect, test } from "vitest";
import { sceneIds } from "@/lib/scenes/scenes";
import type { PanelCategory, PanelProduct } from "@/types/panel";
import {
  checkCombo,
  comboFormOf,
  previewCombo,
  savingsText,
  toStoreProduct,
} from "./combos";

const NOW = new Date("2026-12-24T12:00:00Z");

const category = (id: string, isActive = true): PanelCategory => ({
  id,
  slug: id,
  name: id,
  description: "",
  sceneId: sceneIds[1],
  isActive,
  productCount: 1,
  slideCount: 0,
});
const categories = [category("c"), category("escondida", false)];

const product = (changes: Partial<PanelProduct> = {}): PanelProduct => ({
  id: "a",
  slug: "a",
  kind: "simple",
  categoryId: "c",
  name: "X-Salada",
  description: "Pão",
  sceneId: null,
  photo: null,
  priceCents: 2000,
  promoPriceCents: null,
  promoStartsAt: null,
  promoEndsAt: null,
  badge: null,
  isActive: true,
  isAvailable: true,
  isFeatured: false,
  isBestSeller: false,
  groupIds: [],
  comboItems: [],
  comboNames: [],
  slideCount: 0,
  ...changes,
});

const drink = product({ id: "b", name: "Suco", priceCents: 1000 });
const combo = (changes: Partial<PanelProduct> = {}) =>
  product({
    id: "k",
    kind: "combo",
    name: "Combo",
    priceCents: 4000,
    comboItems: [
      { productId: "a", quantity: 2 },
      { productId: "b", quantity: 1 },
    ],
    ...changes,
  });

const check = (value: PanelProduct, products = [product(), drink]) =>
  checkCombo(toStoreProduct(value, categories, NOW), products, categories, NOW);

/** O Intl separa "R$" do número com espaço que não quebra. */
const plain = (text: string | null) => text?.replaceAll("\u00a0", " ");

describe("toStoreProduct", () => {
  test("só leva o promocional que está valendo no instante", () => {
    const sale = { promoPriceCents: 1500, promoStartsAt: "2026-12-24T12:00:00Z", promoEndsAt: "2026-12-25T00:00:00Z" };
    expect(toStoreProduct(product(sale), categories, NOW).promoPriceCents).toBe(1500);
    expect(toStoreProduct(product(sale), categories, new Date("2026-12-24T11:59:00Z")).promoPriceCents).toBeNull();
    expect(toStoreProduct(product(sale), categories, new Date("2026-12-25T00:00:00Z")).promoPriceCents).toBeNull();
    expect(toStoreProduct(product(sale), categories, null).promoPriceCents).toBeNull();
  });

  test("leva os itens e o visual da categoria", () => {
    expect(toStoreProduct(combo(), categories, NOW)).toMatchObject({
      sceneId: sceneIds[1],
      image: null,
      comboItems: combo().comboItems,
    });
  });
});

describe("checkCombo", () => {
  test("soma os itens separados e calcula a economia", () => {
    expect(check(combo())).toEqual({
      separatelyCents: 5000,
      savingsCents: 1000,
      warnings: [],
      isSoldOut: false,
      hasHidden: false,
    });
  });

  test("usa o promocional dos itens e do combo", () => {
    const items = [product({ promoPriceCents: 1500 }), drink];
    expect(check(combo({ promoPriceCents: 3500 }), items)).toMatchObject({
      separatelyCents: 4000,
      savingsCents: 500,
    });
  });

  test.each([
    ["produto escondido", product({ isActive: false })],
    ["categoria escondida", product({ categoryId: "escondida" })],
  ])("%s zera a economia e esgota o combo", (_, hidden) => {
    expect(check(combo(), [hidden, drink])).toMatchObject({
      separatelyCents: 5000,
      savingsCents: 0,
      isSoldOut: true,
      hasHidden: true,
      warnings: ["X-Salada está escondido: na loja o combo aparece esgotado"],
    });
  });

  test("item com Esgotado hoje esgota o combo", () => {
    expect(check(combo(), [product({ isAvailable: false }), drink])).toMatchObject({
      savingsCents: 1000,
      isSoldOut: true,
      hasHidden: false,
      warnings: ["X-Salada está com “Esgotado hoje”: na loja o combo aparece esgotado"],
    });
  });

  test("o próprio combo esgotado", () => {
    expect(check(combo({ isAvailable: false }))).toMatchObject({ isSoldOut: true, warnings: [] });
  });

  test("item que não existe mais", () => {
    expect(check(combo(), [drink])).toMatchObject({
      separatelyCents: null,
      savingsCents: 0,
      isSoldOut: true,
      warnings: ["Um produto deste combo não existe mais: tire-o e salve"],
    });
  });

  test("sem itens não há conta", () => {
    expect(check(combo({ comboItems: [] }))).toMatchObject({ separatelyCents: null, warnings: [] });
  });
});

describe("savingsText", () => {
  const text = (value: PanelProduct, products?: PanelProduct[]) =>
    plain(savingsText(toStoreProduct(value, categories, NOW), check(value, products)));

  test("diz a economia, ou que não fica mais barato", () => {
    expect(text(combo())).toBe("Separado custa R$ 50,00; o cliente economiza R$ 10,00");
    for (const priceCents of [5000, 6000]) {
      expect(text(combo({ priceCents }))).toBe(
        "Separado custa R$ 50,00. O combo não fica mais barato que pedir separado.",
      );
    }
  });

  test("sem preço só diz quanto custa separado; escondido não promete economia", () => {
    expect(text(combo({ priceCents: 0 }))).toBe("Separado custa R$ 50,00");
    expect(text(combo(), [product({ isActive: false }), drink])).toBe(
      "Separado custa R$ 50,00. A loja não mostra economia enquanto houver produto escondido.",
    );
    expect(text(combo({ comboItems: [] }))).toBeUndefined();
  });
});

test("previewCombo usa o rascunho pela metade", () => {
  const draft = {
    ...comboFormOf(combo(), "America/Sao_Paulo"),
    name: " ",
    priceCents: null,
    hasPromo: false,
  };
  expect(previewCombo(draft, { categories, nowLocal: null })).toMatchObject({
    name: "Nome do combo",
    priceCents: 0,
    comboItems: combo().comboItems,
    optionGroups: [],
  });
});

test("comboFormOf leva os itens e não leva grupos", () => {
  const form = comboFormOf(combo(), "America/Sao_Paulo");
  expect(form.items).toEqual(combo().comboItems);
  expect(form).not.toHaveProperty("groupIds");
});
