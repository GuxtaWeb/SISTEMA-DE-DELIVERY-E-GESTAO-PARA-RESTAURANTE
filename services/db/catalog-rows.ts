import type {
  Catalog,
  Category,
  OptionGroup,
  Product,
  ProductOption,
} from "@/types/catalog";
import type { Tables } from "@/types/database";
import { formatError, sortRows, toPicture } from "./shared-rows";

/* Das linhas do banco para o cardápio da loja. */

export type CatalogRows = {
  categories: Tables<"categories">[];
  products: Tables<"products">[];
  optionGroups: Tables<"product_option_groups">[];
  options: Tables<"product_options">[];
  groupLinks: Tables<"product_option_group_links">[];
  comboItems: Tables<"combo_items">[];
};

export function toCatalog(
  rows: CatalogRows,
  { supabaseUrl, now }: { supabaseUrl: string; now: Date },
): Catalog {
  const categories = new Map(
    sortRows(rows.categories).map((row, position) => {
      const category: Category = {
        id: row.id,
        slug: row.slug,
        name: row.name,
        description: row.description,
        sceneId: row.scene,
      };
      return [row.id, { category, position }];
    }),
  );
  const productRows = new Map(rows.products.map((row) => [row.id, row]));
  const groups = toOptionGroups(rows, supabaseUrl);

  const links = sortRows(rows.groupLinks).map((link) => {
    const row = `${link.product_id}/${link.group_id}`;
    const table = "product_option_group_links";
    getParent(productRows, link.product_id, `${table}.product_id`, row);
    const group = getParent(groups, link.group_id, `${table}.group_id`, row);
    return { productId: link.product_id, group };
  });
  const linksByProduct = Map.groupBy(links, ({ productId }) => productId);

  const comboItems = sortRows(rows.comboItems);
  for (const { combo_id, product_id } of comboItems) {
    const row = `${combo_id}/${product_id}`;
    getParent(productRows, combo_id, "combo_items.combo_id", row);
  }
  const itemsByCombo = Map.groupBy(comboItems, ({ combo_id }) => combo_id);

  /** `path` são os combos já abertos: voltar a um deles é ciclo. */
  const isAvailable = (id: string, path = new Set<string>()): boolean => {
    const row = productRows.get(id);
    if (!row?.is_available) return false;
    if (row.kind !== "combo") return true;
    if (path.has(id)) return false;

    const items = itemsByCombo.get(id) ?? [];
    path.add(id);
    const complete =
      items.length > 0 &&
      items.every(({ product_id }) => isAvailable(product_id, path));
    path.delete(id);
    return complete;
  };

  const products = sortRows(rows.products)
    .map((row) => ({
      row,
      ...getParent(
        categories,
        row.category_id,
        "products.category_id",
        row.slug,
      ),
    }))
    // A ordenação é estável: dentro da categoria fica a dos produtos.
    .toSorted((a, b) => a.position - b.position)
    .map(({ row, category }): Product => {
      const promo = readPromoPeriod(row);
      const isOnSale =
        promo.startsAt <= now.getTime() && now.getTime() < promo.endsAt;
      const items = row.kind === "combo" ? (itemsByCombo.get(row.id) ?? []) : [];

      return {
        id: row.id,
        slug: row.slug,
        categoryId: row.category_id,
        name: row.name,
        description: row.description,
        sceneId: row.scene ?? category.sceneId,
        image: toPicture("products", row, row.slug, supabaseUrl),
        priceCents: row.price_cents,
        promoPriceCents: isOnSale ? row.promo_price_cents : null,
        badge: row.badge,
        isAvailable: isAvailable(row.id),
        isFeatured: row.is_featured,
        isBestSeller: row.is_best_seller,
        optionGroups: (linksByProduct.get(row.id) ?? []).map(
          ({ group }) => group,
        ),
        comboItems: items.map(({ product_id, quantity }) => ({
          productId: product_id,
          quantity,
        })),
      };
    });

  const used = new Set(products.map(({ categoryId }) => categoryId));

  return {
    // Categoria sem produto só levaria a uma lista vazia.
    categories: [...categories.values()]
      .map(({ category }) => category)
      .filter(({ id }) => used.has(id)),
    products,
  };
}

/** Cache curto o bastante para a promoção entrar e sair na hora. */
export function secondsUntilPromoChange(
  products: Tables<"products">[],
  now: Date,
): number {
  const upcoming = products
    .map(readPromoPeriod)
    .flatMap(({ startsAt, endsAt }) => [startsAt, endsAt])
    .filter((instant) => instant > now.getTime());
  // Sem virada, o mínimo é Infinity e o teto resolve.
  const seconds = Math.ceil((Math.min(...upcoming) - now.getTime()) / 1000);
  return Math.min(3600, Math.max(60, seconds));
}

function toOptionGroups(
  rows: CatalogRows,
  supabaseUrl: string,
): Map<string, OptionGroup> {
  const groups = new Map(
    rows.optionGroups.map((row): [string, OptionGroup] => [
      row.id,
      {
        id: row.id,
        kind: row.kind,
        name: row.name,
        minSelect: row.min_select,
        maxSelect: row.max_select,
        options: [],
      },
    ]),
  );

  for (const row of sortRows(rows.options)) {
    const group = getParent(
      groups,
      row.group_id,
      "product_options.group_id",
      row.id,
    );
    const option: ProductOption = {
      id: row.id,
      name: row.name,
      priceCents: row.price_cents,
      maxQuantity: row.max_quantity,
      isAvailable: row.is_available,
      image: toPicture("product_options", row, row.id, supabaseUrl),
    };
    group.options.push(option);
  }
  return groups;
}

/** A linha apontada tem de ter vindo: sumir calado esconderia o defeito. */
function getParent<Parent>(
  parents: Map<string, Parent>,
  id: string,
  field: string,
  row: string,
): Parent {
  const parent = parents.get(id);
  if (parent === undefined) {
    throw formatError(field, row, "aponta para uma linha que não veio");
  }
  return parent;
}

/** Sem o fuso no texto, o `Date` usaria o da máquina. */
const TIMESTAMP = /^\d{4}-\d\d-\d\dT.+(Z|[+-]\d\d:\d\d)$/;

/** Sem data, a promoção não tem limite daquele lado. */
function readPromoPeriod(row: Tables<"products">) {
  const read = (
    column: "promo_starts_at" | "promo_ends_at",
    unbounded: number,
  ) => {
    const value = row[column];
    if (value === null) return unbounded;
    // O Postgres tem as duas, e o `Date` não as entende.
    if (value === "infinity") return Infinity;
    if (value === "-infinity") return -Infinity;

    const instant = TIMESTAMP.test(value) ? Date.parse(value) : NaN;
    if (Number.isNaN(instant)) {
      throw formatError(`products.${column}`, row.slug, "data ilegível");
    }
    return instant;
  };

  return {
    startsAt: read("promo_starts_at", -Infinity),
    endsAt: read("promo_ends_at", Infinity),
  };
}
