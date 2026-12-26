import { describe, expect, test } from "vitest";
import type { PanelCategory, PanelProduct, PanelSlide } from "@/types/panel";
import {
  draftSlide,
  previewSlide,
  slideCountsText,
  slideFormOf,
  slideStatus,
  slideStatuses,
} from "./slides";

const NOW = new Date("2026-12-24T12:00:00Z");
const photo = { path: "banner/a.webp", width: 10, height: 10, src: "http://x/a.webp" };

const category = (changes: Partial<PanelCategory> = {}): PanelCategory => ({
  id: "c",
  slug: "lanches",
  name: "Lanches",
  description: "",
  sceneId: "brasa",
  isActive: true,
  productCount: 1,
  slideCount: 0,
  ...changes,
});

const product = (changes: Partial<PanelProduct> = {}): PanelProduct => ({
  id: "p",
  slug: "x",
  kind: "simple",
  categoryId: "c",
  name: "X-Bacon",
  description: "Pão",
  sceneId: null,
  photo,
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

const slide = (changes: Partial<PanelSlide> = {}): PanelSlide => ({
  id: "s",
  sceneId: "brasa",
  eyebrow: "Da casa",
  title: ["X-Bacon"],
  description: "Bom",
  photo: null,
  productId: "p",
  categoryId: "d",
  primaryLabel: "Pedir",
  secondaryLabel: "Ver doces",
  ingredients: [],
  particles: [],
  isActive: true,
  ...changes,
});

const other = category({ id: "d", slug: "doces", name: "Doces" });

/** Sem ele, a categoria Doces não existe na loja. */
const sweet = product({ id: "q", categoryId: "d", name: "Pudim" });

const status = (
  value: PanelSlide,
  products = [product(), sweet],
  categories = [category(), other],
) => slideStatus(value, { products, categories, now: NOW });

test("aparece, com a foto do produto quando não tem a sua", () => {
  expect(status(slide())).toEqual({ state: "shown", image: expect.objectContaining({ src: photo.src }), notes: [] });
});

test.each([
  ["produto escondido", [product({ isActive: false }), sweet], [category(), other], "X-Bacon está escondido no cardápio."],
  ["categoria do produto escondida", [product(), sweet], [category({ isActive: false }), other], "X-Bacon está na categoria Lanches, que está escondida."],
])("%s: leva à categoria do slide", (_, products, categories, cause) => {
  expect(status(slide({ photo }), products, categories)).toMatchObject({
    state: "to-category",
    notes: [`${cause} Na loja o slide leva para a categoria Doces.`],
  });
});

test("escondido e sem categoria para levar: não aparece", () => {
  expect(status(slide({ categoryId: null, secondaryLabel: null, photo }), [product({ isActive: false })])).toMatchObject({
    state: "no-destination",
    notes: ["X-Bacon está escondido no cardápio. Este slide não aparece na loja: mostre o produto ou escolha outro destino."],
  });
});

test("produto apagado", () => {
  expect(status(slide({ productId: null, photo }))).toMatchObject({
    state: "to-category",
    notes: ["O produto deste slide foi apagado. Na loja ele leva para a categoria Doces."],
  });
  expect(status(slide({ productId: null, categoryId: null, photo }))).toMatchObject({
    state: "no-destination",
    notes: ["O produto deste slide foi apagado. Este slide não aparece na loja: escolha outro destino."],
  });
});

test("destino que é só categoria", () => {
  const only = slide({ productId: null, secondaryLabel: null, photo });
  expect(status(only)).toMatchObject({ state: "shown", notes: [] });
  expect(status(only, [], [category({ ...other, isActive: false })])).toMatchObject({
    state: "no-destination",
    notes: ["A categoria Doces está escondida. Este slide não aparece na loja: mostre a categoria ou escolha outro destino."],
  });
  expect(status({ ...only, categoryId: null })).toMatchObject({
    state: "no-destination",
    notes: ["Este slide ficou sem destino. Ele não aparece na loja: escolha um destino."],
  });
});

test.each([
  ["sem produto", []],
  ["só com produto escondido", [{ ...sweet, isActive: false }]],
])("destino é uma categoria %s: não aparece", (_, products) => {
  const only = slide({ productId: null, secondaryLabel: null, photo });
  expect(status(only, [product(), ...products])).toMatchObject({
    state: "no-destination",
    notes: ["A categoria Doces não tem produto que apareça na loja. Este slide também não aparece: ponha um produto nela ou escolha outro destino."],
  });
  // Esgotado ainda aparece na loja, e a categoria com ele.
  expect(status(only, [{ ...sweet, isAvailable: false }])).toMatchObject({ state: "shown", notes: [] });
});

test("sem foto não aparece", () => {
  expect(status(slide(), [product({ photo: null })])).toMatchObject({
    state: "no-photo",
    image: null,
    notes: ["Este slide não aparece na loja: falta a foto. Ponha uma foto no slide ou em X-Bacon."],
  });
  expect(status(slide({ productId: null, secondaryLabel: null }))).toMatchObject({
    state: "no-photo",
    notes: ["Este slide não aparece na loja: falta a foto. Ponha uma foto no slide."],
  });
});

test("produto esgotado aparece, com aviso; o combo também pelos itens", () => {
  expect(status(slide(), [product({ isAvailable: false })])).toMatchObject({
    state: "shown",
    notes: ["X-Bacon aparece esgotado na loja. O slide continua aparecendo, mas não dá para pedir."],
  });
  const item = product({ id: "i", isActive: false });
  const combo = product({ kind: "combo", comboItems: [{ productId: "i", quantity: 1 }] });
  expect(status(slide(), [combo, item]).notes).toHaveLength(1);
});

test("conta quem aparece e quem pede atenção, só entre os ligados", () => {
  const slides = [
    slide({ id: "a" }),
    slide({ id: "b", productId: null, photo }),
    slide({ id: "c", productId: null, categoryId: null }),
    slide({ id: "d", isActive: false, categoryId: null, productId: null }),
  ];
  const statuses = slideStatuses(slides, { products: [product(), sweet], categories: [category(), other], now: NOW });
  expect(slideCountsText(slides, statuses)).toEqual({
    shown: "2 slides aparecem na loja",
    attention: "2 pedem atenção",
  });
  expect(slideCountsText([slides[0]], statuses)).toEqual({ shown: "1 slide aparece na loja", attention: null });
  expect(slideCountsText([], statuses)).toEqual({ shown: "Nenhum slide aparece na loja", attention: null });
});

describe("o formulário do slide", () => {
  const context = { products: [product()], categories: [category(), other], now: NOW };

  test("abre com o destino certo", () => {
    expect(slideFormOf(slide())).toMatchObject({ target: "product", productId: "p", categoryId: "d", line1: "X-Bacon", line2: "" });
    // Produto sem segundo botão não carrega a categoria.
    expect(slideFormOf(slide({ secondaryLabel: null }))).toMatchObject({ categoryId: "" });
    expect(slideFormOf(slide({ productId: null, secondaryLabel: null }))).toMatchObject({ target: "category", categoryId: "d" });
    // Produto apagado: pede outro.
    expect(slideFormOf(slide({ productId: null }))).toMatchObject({ target: "product", productId: "", secondaryLabel: "Ver doces" });
  });

  test("o rascunho dá os mesmos avisos da lista, com o id em qualquer caixa", () => {
    const form = { ...slideFormOf(slide()), productId: "P" };
    const hidden = { ...context, products: [product({ isActive: false })] };
    expect(slideStatus(draftSlide(form), hidden).notes).toEqual(slideStatus(slide(), hidden).notes);
  });

  test("a categoria sozinha não leva produto nem segundo texto", () => {
    const form = { ...slideFormOf(slide()), target: "category" as const };
    expect(draftSlide(form)).toMatchObject({ productId: null, secondaryLabel: null, categoryId: "d" });
  });

  test("a prévia usa exemplos no que está vazio e a foto do produto", () => {
    const empty = { ...slideFormOf(slide()), eyebrow: "", line1: " ", description: "", primaryLabel: "", secondaryLabel: "", categoryId: "" };
    expect(previewSlide(empty, { products: [product()], particles: [] })).toMatchObject({
      eyebrow: "Etiqueta",
      title: ["Título do slide"],
      description: "A descrição do slide aparece aqui.",
      image: { src: photo.src },
      primary: { label: "Botão principal", href: "#" },
      secondary: null,
    });
    expect(previewSlide({ ...empty, productId: "" }, { products: [], particles: [] }).image).toBeNull();
  });
});
