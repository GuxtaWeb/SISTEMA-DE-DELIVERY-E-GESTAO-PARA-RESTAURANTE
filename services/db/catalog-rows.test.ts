import { describe, expect, expectTypeOf, test } from "vitest";
import { demoCatalog } from "@/services/demo/catalog";
import type { SceneId } from "@/lib/scenes/scenes";
import type { Catalog, OptionGroupKind } from "@/types/catalog";
import type { Enums, Tables } from "@/types/database";
import {
  type CatalogRows,
  secondsUntilPromoChange,
  toCatalog,
} from "./catalog-rows";

const created = "2026-01-01T00:00:00+00:00";
const supabaseUrl = "https://exemplo.supabase.co";
/** Meio-dia em Brasília. */
const now = new Date("2026-12-23T12:00:00-03:00");

const category = (
  id: string,
  changes: Partial<Tables<"categories">> = {},
): Tables<"categories"> => ({
  id,
  slug: `slug-${id}`,
  name: `Categoria ${id}`,
  description: "Descrição",
  scene: "brasa",
  sort_order: 0,
  is_active: true,
  created_at: created,
  ...changes,
});

const product = (
  id: string,
  changes: Partial<Tables<"products">> = {},
): Tables<"products"> => ({
  id,
  category_id: "c1",
  slug: `slug-${id}`,
  name: `Produto ${id}`,
  description: "Descrição",
  image_path: null,
  image_width: null,
  image_height: null,
  sort_order: 0,
  is_active: true,
  is_available: true,
  is_featured: false,
  is_best_seller: false,
  kind: "simple",
  scene: null,
  price_cents: 2000,
  promo_price_cents: null,
  promo_starts_at: null,
  promo_ends_at: null,
  badge: null,
  created_at: created,
  ...changes,
});

const group = (
  id: string,
  changes: Partial<Tables<"product_option_groups">> = {},
): Tables<"product_option_groups"> => ({
  id,
  name: `Grupo ${id}`,
  kind: "extra",
  min_select: 0,
  max_select: 2,
  created_at: created,
  ...changes,
});

const option = (
  id: string,
  changes: Partial<Tables<"product_options">> = {},
): Tables<"product_options"> => ({
  id,
  group_id: "g1",
  name: `Opção ${id}`,
  price_cents: 100,
  max_quantity: 1,
  is_available: true,
  image_path: null,
  image_width: null,
  image_height: null,
  sort_order: 0,
  created_at: created,
  ...changes,
});

const link = (
  product_id: string,
  group_id: string,
  sort_order = 0,
): Tables<"product_option_group_links"> => ({
  product_id,
  group_id,
  sort_order,
  created_at: created,
});

const item = (
  combo_id: string,
  product_id: string,
  sort_order = 0,
): Tables<"combo_items"> => ({
  combo_id,
  product_id,
  quantity: 1,
  sort_order,
  created_at: created,
});

const rows = (changes: Partial<CatalogRows> = {}): CatalogRows => ({
  categories: [category("c1")],
  products: [],
  optionGroups: [],
  options: [],
  groupLinks: [],
  comboItems: [],
  ...changes,
});

const convert = (changes: Partial<CatalogRows> = {}) =>
  toCatalog(rows(changes), { supabaseUrl, now });

const only = (changes: Partial<Tables<"products">>) =>
  convert({ products: [product("p1", changes)] }).products[0];

const ids = (list: { id: string }[]) => list.map(({ id }) => id);

test("as listas fechadas do banco são as do código", () => {
  expectTypeOf<Enums<"scene_id">>().toEqualTypeOf<SceneId>();
  expectTypeOf<Enums<"option_group_kind">>().toEqualTypeOf<OptionGroupKind>();
  expectTypeOf<Enums<"product_kind">>().toEqualTypeOf<"simple" | "combo">();
});

describe("forma", () => {
  const catalog = convert({
    products: [
      product("p1", {
        image_path: "p1.webp",
        image_width: 10,
        image_height: 20,
        is_featured: true,
        is_best_seller: true,
        badge: "Da casa",
      }),
    ],
    optionGroups: [group("g1", { min_select: 1 })],
    options: [option("o1", { max_quantity: 3, is_available: false })],
    groupLinks: [link("p1", "g1")],
  });

  test("monta categorias, produtos, grupos e opções", () => {
    expect(catalog).toStrictEqual({
      categories: [
        {
          id: "c1",
          slug: "slug-c1",
          name: "Categoria c1",
          description: "Descrição",
          sceneId: "brasa",
        },
      ],
      products: [
        {
          id: "p1",
          slug: "slug-p1",
          categoryId: "c1",
          name: "Produto p1",
          description: "Descrição",
          sceneId: "brasa",
          image: {
            src: `${supabaseUrl}/storage/v1/object/public/cardapio/p1.webp`,
            width: 10,
            height: 20,
          },
          priceCents: 2000,
          promoPriceCents: null,
          badge: "Da casa",
          isAvailable: true,
          isFeatured: true,
          isBestSeller: true,
          optionGroups: [
            {
              id: "g1",
              kind: "extra",
              name: "Grupo g1",
              minSelect: 1,
              maxSelect: 2,
              options: [
                {
                  id: "o1",
                  name: "Opção o1",
                  priceCents: 100,
                  maxQuantity: 3,
                  isAvailable: false,
                  image: null,
                },
              ],
            },
          ],
          comboItems: [],
        },
      ],
    } satisfies Catalog);
  });

  test("tem as mesmas chaves da demonstração", () => {
    const keys = (value: object) => Object.keys(value).sort();
    const demo = demoCatalog.products.find(
      ({ optionGroups }) => optionGroups.length > 0,
    )!;
    const [built] = catalog.products;

    expect(keys(catalog)).toEqual(keys(demoCatalog));
    expect(keys(catalog.categories[0])).toEqual(
      keys(demoCatalog.categories[0]),
    );
    expect(keys(built)).toEqual(keys(demo));
    expect(keys(built.optionGroups[0])).toEqual(keys(demo.optionGroups[0]));
    expect(keys(built.optionGroups[0].options[0])).toEqual(
      keys(demo.optionGroups[0].options[0]),
    );
  });

  test("a cena do produto vale mais que a da categoria", () => {
    expect(only({ scene: "mare" }).sceneId).toBe("mare");
    expect(only({ scene: null }).sceneId).toBe("brasa");
  });

  test("foto pela metade é erro, no produto e na opção", () => {
    expect(() => only({ image_path: "p1.webp" })).toThrow(
      "products.image_width (linha slug-p1)",
    );
    expect(() =>
      convert({
        optionGroups: [group("g1")],
        options: [option("o1", { image_width: 10 })],
      }),
    ).toThrow("product_options.image_path (linha o1)");
  });
});

describe("categoria sem produto não aparece", () => {
  test("quando nenhuma tem", () => {
    expect(convert()).toEqual({ categories: [], products: [] });
  });

  test("ao lado de outra que tem, mesmo que só esgotado", () => {
    const { categories } = convert({
      categories: [category("c1"), category("c2"), category("c3")],
      products: [
        product("p1", { category_id: "c3" }),
        product("p2", { is_available: false }),
      ],
    });

    expect(ids(categories)).toEqual(["c1", "c3"]);
  });
});

describe("ordem", () => {
  const received = rows({
    categories: [
      category("c2", { sort_order: 2 }),
      category("c1", { sort_order: 1 }),
    ],
    products: [
      product("p3", { category_id: "c2", sort_order: 0 }),
      product("p2", { sort_order: 2 }),
      product("p1", { sort_order: 1 }),
    ],
    optionGroups: [group("g1"), group("g2")],
    options: [
      option("o2", { sort_order: 2 }),
      option("o1", { sort_order: 1 }),
    ],
    groupLinks: [link("p1", "g1", 2), link("p1", "g2", 1)],
    comboItems: [item("p1", "p2", 2), item("p1", "p3", 1)],
  });
  received.products[2].kind = "combo";
  const before = structuredClone(received);
  const catalog = toCatalog(received, { supabaseUrl, now });
  const [first] = catalog.products;

  test("categorias pela ordenação", () => {
    expect(ids(catalog.categories)).toEqual(["c1", "c2"]);
  });

  test("produtos pela categoria e depois pela ordenação", () => {
    expect(ids(catalog.products)).toEqual(["p1", "p2", "p3"]);
  });

  test("grupos pela ordem do vínculo e opções pela ordenação", () => {
    expect(ids(first.optionGroups)).toEqual(["g2", "g1"]);
    expect(ids(first.optionGroups[1].options)).toEqual(["o1", "o2"]);
  });

  test("itens do combo pela ordenação", () => {
    expect(first.comboItems).toStrictEqual([
      { productId: "p3", quantity: 1 },
      { productId: "p2", quantity: 1 },
    ]);
  });

  test("as listas recebidas ficam como chegaram", () => {
    expect(received).toStrictEqual(before);
  });
});

describe("promoção", () => {
  const starts = "2026-12-23T15:00:00+00:00";
  const ends = "2026-12-23T18:00:00+00:00";
  const at = (
    instant: string,
    changes: Partial<Tables<"products">> = {},
  ) =>
    toCatalog(
      rows({
        products: [
          product("p1", {
            promo_price_cents: 1500,
            promo_starts_at: starts,
            promo_ends_at: ends,
            ...changes,
          }),
        ],
      }),
      { supabaseUrl, now: new Date(instant) },
    ).products[0].promoPriceCents;

  test.each([
    ["antes", "2026-12-23T14:59:59.999Z", null],
    ["no instante do início", "2026-12-23T15:00:00Z", 1500],
    ["durante", "2026-12-23T16:00:00Z", 1500],
    ["no instante do fim", "2026-12-23T18:00:00Z", null],
    ["depois", "2026-12-23T19:00:00Z", null],
  ])("%s", (_, instant, price) => {
    expect(at(instant)).toBe(price);
  });

  test.each([
    ["sem datas", null, null, 1500],
    ["sem início", null, ends, 1500],
    ["sem fim", starts, null, 1500],
    ["de -infinity a infinity", "-infinity", "infinity", 1500],
    ["começando em infinity", "infinity", null, null],
    ["terminando em -infinity", null, "-infinity", null],
  ])("%s", (_, promo_starts_at, promo_ends_at, price) => {
    expect(
      at("2026-12-23T16:00:00Z", { promo_starts_at, promo_ends_at }),
    ).toBe(price);
  });

  describe.each(["promo_starts_at", "promo_ends_at"])("%s", (field) => {
    test.each([
      ["ilegível", "amanhã"],
      ["incompleta", "2026"],
      // Seria lida no fuso da máquina.
      ["sem fuso", "2026-12-23T15:00:00"],
    ])("data %s é erro", (_, wrong) => {
      expect(() => at("2026-12-23T16:00:00Z", { [field]: wrong })).toThrow(
        `products.${field} (linha slug-p1)`,
      );
    });
  });
});

describe("combo", () => {
  const combo = (id: string, changes: Partial<Tables<"products">> = {}) =>
    product(id, { kind: "combo", ...changes });

  const availability = (
    products: Tables<"products">[],
    comboItems: Tables<"combo_items">[],
  ) =>
    Object.fromEntries(
      convert({ products, comboItems }).products.map((built) => [
        built.id,
        built.isAvailable,
      ]),
    );

  test("com todos os itens disponíveis", () => {
    const result = availability(
      [combo("k"), product("a"), product("b")],
      [item("k", "a"), item("k", "b")],
    );

    expect(result.k).toBe(true);
  });

  test("esgotado por conta própria, mesmo com os itens", () => {
    const result = availability(
      [combo("k", { is_available: false }), product("a")],
      [item("k", "a")],
    );

    expect(result.k).toBe(false);
  });

  test("com um item esgotado", () => {
    const result = availability(
      [combo("k"), product("a"), product("b", { is_available: false })],
      [item("k", "a"), item("k", "b")],
    );

    expect(result).toEqual({ k: false, a: true, b: false });
  });

  test("com um item que não veio, que continua na lista", () => {
    const [built] = convert({
      products: [combo("k")],
      comboItems: [item("k", "escondido")],
    }).products;

    expect(built.isAvailable).toBe(false);
    expect(built.comboItems).toStrictEqual([
      { productId: "escondido", quantity: 1 },
    ]);
  });

  test("sem itens", () => {
    expect(availability([combo("k")], []).k).toBe(false);
  });

  test("com item que é combo, segue a mesma regra", () => {
    const items = [item("k", "m"), item("m", "a")];

    expect(availability([combo("k"), combo("m"), product("a")], items).k).toBe(
      true,
    );
    expect(
      availability(
        [combo("k"), combo("m"), product("a", { is_available: false })],
        items,
      ).k,
    ).toBe(false);
    expect(availability([combo("k"), combo("m")], [item("k", "m")]).k).toBe(
      false,
    );
  });

  test("com o mesmo combo por dois caminhos não é ciclo", () => {
    const result = availability(
      [combo("k"), combo("m"), combo("n"), product("a")],
      [item("k", "m"), item("k", "n"), item("n", "m"), item("m", "a")],
    );

    expect(result.k).toBe(true);
  });

  test("em ciclo não trava e fica indisponível", () => {
    const result = availability(
      [combo("k"), combo("m")],
      [item("k", "m"), item("m", "k")],
    );

    expect(result).toEqual({ k: false, m: false });
  });

  test("produto simples ignora item que sobrou", () => {
    const [built] = convert({
      products: [product("p1"), product("a", { is_available: false })],
      comboItems: [item("p1", "a")],
    }).products;

    expect(built.comboItems).toStrictEqual([]);
    expect(built.isAvailable).toBe(true);
  });
});

describe("linha que aponta para outra que não veio", () => {
  const products = [product("p1")];
  const optionGroups = [group("g1")];

  test.each<[string, Partial<CatalogRows>]>([
    [
      "products.category_id (linha slug-p1)",
      { categories: [], products },
    ],
    [
      "product_option_group_links.product_id (linha x/g1)",
      { optionGroups, groupLinks: [link("x", "g1")] },
    ],
    [
      "product_option_group_links.group_id (linha p1/x)",
      { products, groupLinks: [link("p1", "x")] },
    ],
    [
      "product_options.group_id (linha o1)",
      { options: [option("o1", { group_id: "x" })] },
    ],
    [
      "combo_items.combo_id (linha x/p1)",
      { products, comboItems: [item("x", "p1")] },
    ],
  ])("é erro em %s", (message, changes) => {
    expect(() => convert(changes)).toThrow(message);
  });
});

describe("segundos até a próxima virada de promoção", () => {
  const after = (seconds: number) =>
    new Date(now.getTime() + seconds * 1000).toISOString();
  const seconds = (...changes: Partial<Tables<"products">>[]) =>
    secondsUntilPromoChange(
      changes.map((change, index) => product(`p${index}`, change)),
      now,
    );

  test("sem virada, uma hora", () => {
    expect(seconds()).toBe(3600);
    expect(seconds({})).toBe(3600);
    expect(
      seconds({ promo_starts_at: "-infinity", promo_ends_at: "infinity" }),
    ).toBe(3600);
    expect(seconds({ promo_ends_at: after(-600) })).toBe(3600);
  });

  test("a mais próxima entre inícios e fins, em qualquer ordem", () => {
    expect(
      seconds(
        { promo_ends_at: after(900) },
        { promo_starts_at: after(600), promo_ends_at: after(1200) },
      ),
    ).toBe(600);
    expect(
      seconds({ promo_starts_at: after(-60), promo_ends_at: after(300) }),
    ).toBe(300);
  });

  test("a virada deste instante não conta", () => {
    expect(
      seconds({ promo_starts_at: after(0), promo_ends_at: after(500) }),
    ).toBe(500);
  });

  test("arredonda para cima", () => {
    expect(seconds({ promo_ends_at: after(100.001) })).toBe(101);
  });

  test.each([
    [1, 60],
    [59, 60],
    [60, 60],
    [61, 61],
    [3599, 3599],
    [3600, 3600],
    [3601, 3600],
  ])("virada em %i s dá %i", (distance, expected) => {
    expect(seconds({ promo_ends_at: after(distance) })).toBe(expected);
  });

  test("data ilegível é erro", () => {
    expect(() => seconds({ promo_starts_at: "ontem" })).toThrow(
      "products.promo_starts_at (linha slug-p0)",
    );
  });
});
