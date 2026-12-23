import { describe, expect, test } from "vitest";
import { demoShowcase } from "@/services/demo/showcase";
import type { Catalog, Product } from "@/types/catalog";
import type { Tables } from "@/types/database";
import { toShowcase } from "./showcase-rows";

const supabaseUrl = "https://exemplo.supabase.co";
const folder = `${supabaseUrl}/storage/v1/object/public/cardapio`;
const dishPhoto = { src: "/prato.webp", width: 30, height: 40 };

const product = (id: string, image = dishPhoto): Product => ({
  id,
  slug: `slug-${id}`,
  categoryId: "c1",
  name: "Produto",
  description: "Descrição",
  sceneId: "brasa",
  image,
  priceCents: 2000,
  promoPriceCents: null,
  badge: null,
  isAvailable: true,
  isFeatured: false,
  isBestSeller: false,
  optionGroups: [],
  comboItems: [],
});

const catalog: Catalog = {
  categories: [
    {
      id: "c1",
      slug: "slug-c1",
      name: "Categoria",
      description: "Descrição",
      sceneId: "brasa",
    },
  ],
  products: [product("p1"), { ...product("semfoto"), image: null }],
};

const slide = (
  changes: Partial<Tables<"featured_slides">> = {},
): Tables<"featured_slides"> => ({
  id: "s1",
  scene: "milho",
  eyebrow: "Chamada",
  title: ["Uma", "Duas"],
  description: "Descrição",
  image_path: null,
  image_width: null,
  image_height: null,
  sort_order: 0,
  is_active: true,
  product_id: "p1",
  category_id: "c1",
  primary_label: "Pedir",
  secondary_label: "Ver mais",
  ingredients: [],
  particles: [],
  created_at: "2026-01-01T00:00:00+00:00",
  ...changes,
});

const convert = (changes: Partial<Tables<"featured_slides">> = {}) =>
  toShowcase([slide(changes)], catalog, supabaseUrl);

const piece = { path: "i/tomate.webp", width: 10, height: 20 };
const picture = { src: `${folder}/i/tomate.webp`, width: 10, height: 20 };

const order = { label: "Pedir", href: "/produto/slug-p1" };
const browse = { label: "Ver mais", href: "/cardapio?categoria=slug-c1" };

test("monta o slide com as chaves da demonstração", () => {
  const [built] = convert({ ingredients: [piece], particles: [piece] });

  expect(built).toStrictEqual({
    id: "s1",
    sceneId: "milho",
    eyebrow: "Chamada",
    title: ["Uma", "Duas"],
    description: "Descrição",
    image: dishPhoto,
    ingredients: [{ image: picture }],
    particles: [picture],
    primary: order,
    secondary: browse,
  });
  expect(Object.keys(built).sort()).toEqual(
    Object.keys(demoShowcase[0]).sort(),
  );
});

test("slides pela ordenação, sem mexer na lista recebida", () => {
  const received = [
    slide({ id: "b", sort_order: 2 }),
    slide({ id: "a", sort_order: 1 }),
  ];
  const before = structuredClone(received);

  const built = toShowcase(received, catalog, supabaseUrl);

  expect(built.map(({ id }) => id)).toEqual(["a", "b"]);
  expect(received).toStrictEqual(before);
});

describe("foto", () => {
  const own = { image_path: "s.webp", image_width: 1, image_height: 2 };

  test("a do slide vale mais que a do produto", () => {
    expect(convert(own)[0].image).toStrictEqual({
      src: `${folder}/s.webp`,
      width: 1,
      height: 2,
    });
  });

  test("vazia, herda a do produto", () => {
    expect(convert()[0].image).toStrictEqual(dishPhoto);
  });

  test.each([
    ["produto sem foto", "semfoto"],
    ["produto escondido", "escondido"],
    ["sem produto", null],
  ])("sem foto própria e %s, o slide sai", (_, product_id) => {
    expect(convert({ product_id })).toEqual([]);
  });

  test("foto pela metade é erro", () => {
    expect(() => convert({ image_path: "s.webp" })).toThrow(
      "featured_slides.image_width (linha s1)",
    );
  });
});

describe("botões", () => {
  const own = { image_path: "s.webp", image_width: 1, image_height: 2 };
  const buttons = (changes: Partial<Tables<"featured_slides">>) =>
    convert({ ...own, ...changes }).map(({ primary, secondary }) => ({
      primary,
      secondary,
    }));
  const categoryOnly = (label: string) => [
    { primary: { ...browse, label }, secondary: null },
  ];

  test("produto e categoria dão dois", () => {
    expect(buttons({})).toStrictEqual([
      { primary: order, secondary: browse },
    ]);
  });

  test("sem o texto do segundo, fica só o do produto", () => {
    expect(buttons({ secondary_label: null })).toStrictEqual([
      { primary: order, secondary: null },
    ]);
  });

  test.each([
    ["sem categoria", null],
    ["com a categoria escondida", "escondida"],
  ])("só produto, %s", (_, category_id) => {
    expect(buttons({ category_id })).toStrictEqual([
      { primary: order, secondary: null },
    ]);
  });

  test.each([
    ["sem produto", null],
    ["com o produto escondido", "escondido"],
  ])("só categoria, %s: usa o texto da categoria", (_, product_id) => {
    expect(buttons({ product_id })).toStrictEqual(categoryOnly("Ver mais"));
  });

  test("só categoria desde sempre aceita o primeiro texto", () => {
    expect(
      buttons({ product_id: null, secondary_label: null }),
    ).toStrictEqual(categoryOnly("Pedir"));
  });

  test("com o produto escondido, o primeiro texto não serve", () => {
    expect(
      buttons({ product_id: "escondido", secondary_label: null }),
    ).toEqual([]);
  });

  test.each([
    ["sem os dois", null, null],
    ["com os dois escondidos", "escondido", "escondida"],
  ])("%s, o slide sai", (_, product_id, category_id) => {
    expect(buttons({ product_id, category_id })).toEqual([]);
  });
});

describe("ingredientes e partículas", () => {
  const adjusted = { ...piece, scale: 1.2, rotation: -30 };

  test("leva scale e rotation só quando existem", () => {
    const [built] = convert({
      ingredients: [
        adjusted,
        { ...piece, scale: 0.8 },
        { ...piece, rotation: 0 },
      ],
    });

    expect(built.ingredients).toStrictEqual([
      { image: picture, scale: 1.2, rotation: -30 },
      { image: picture, scale: 0.8 },
      { image: picture, rotation: 0 },
    ]);
  });

  test("partícula é só a foto, mesmo com scale e rotation", () => {
    expect(convert({ particles: [adjusted] })[0].particles).toStrictEqual([
      picture,
    ]);
  });

  describe.each(["ingredients", "particles"])("%s torto", (field) => {
    test.each([
      ["sem path", { width: 1, height: 1 }],
      ["path em branco", { ...piece, path: " " }],
      ["largura em texto", { ...piece, width: "10" }],
      ["largura zero", { ...piece, width: 0 }],
      ["altura quebrada", { ...piece, height: 1.5 }],
      ["scale zero", { ...piece, scale: 0 }],
      ["scale nulo", { ...piece, scale: null }],
      ["rotation em texto", { ...piece, rotation: "90" }],
      ["chave a mais", { ...piece, escala: 1 }],
      ["item nulo", null],
    ])("%s é erro", (_, wrong) => {
      expect(() => convert({ [field]: [piece, wrong] })).toThrow(
        `featured_slides.${field} (linha s1): item 2`,
      );
    });

    test("fora de lista é erro", () => {
      expect(() => convert({ [field]: {} })).toThrow(
        `featured_slides.${field} (linha s1): precisa ser uma lista`,
      );
    });
  });
});
