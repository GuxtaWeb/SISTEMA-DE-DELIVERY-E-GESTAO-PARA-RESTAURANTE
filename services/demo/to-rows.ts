import { createHash } from "node:crypto";
import type { CatalogRows } from "@/services/db/catalog-rows";
import type { SettingsRow } from "@/services/db/restaurant-rows";
import type { Picture } from "@/types/catalog";
import type { Database, Tables } from "@/types/database";
import type { SlideLink } from "@/types/showcase";
import { demoCatalog } from "./catalog";
import { demoRestaurant } from "./restaurant";
import { demoShowcase } from "./showcase";

/* Da demonstração para as linhas do banco: o caminho de volta de services/db. */

export type DemoRows = {
  catalog: CatalogRows;
  slides: Tables<"featured_slides">[];
  settings: SettingsRow;
  hours: Tables<"business_hours">[];
  zones: Tables<"delivery_zones">[];
};

/** Igual em todas as linhas: quem ordena é o `sort_order`. */
const created_at = "2026-01-01T00:00:00+00:00";

/** Sempre o mesmo para a mesma tabela e texto, no formato de um uuid v5. */
export function demoId(
  table: keyof Database["public"]["Tables"],
  text: string,
): string {
  const hash = createHash("sha1").update(`${table}/${text}`).digest();
  hash[6] = (hash[6] & 0x0f) | 0x50;
  hash[8] = (hash[8] & 0x3f) | 0x80;
  return hash
    .toString("hex", 0, 16)
    .replace(/^(.{8})(.{4})(.{4})(.{4})/, "$1-$2-$3-$4-");
}

/** No bucket, o nome é o caminho dentro de public/images. */
const photoPath = (src: string) => src.replace(/^\/images\//, "");

const photoColumns = (picture: Picture | null) => ({
  image_path: picture && photoPath(picture.src),
  image_width: picture && picture.width,
  image_height: picture && picture.height,
});

export function toDemoRows(showcase = demoShowcase): DemoRows {
  const { categories, products } = demoCatalog;
  const { operation, delivery } = demoRestaurant;
  const categoryId = (id: string) => demoId("categories", id);
  const productId = (id: string) => demoId("products", id);
  const groupId = (id: string) => demoId("product_option_groups", id);
  // Um grupo serve a vários produtos: vira uma linha só, com vários vínculos.
  const groups = [
    ...new Map(
      products
        .flatMap(({ optionGroups }) => optionGroups)
        .map((group) => [group.id, group]),
    ).values(),
  ];

  const catalog: CatalogRows = {
    categories: categories.map((category, sort_order) => ({
      id: categoryId(category.id),
      slug: category.slug,
      name: category.name,
      description: category.description,
      scene: category.sceneId,
      sort_order,
      is_active: true,
      created_at,
    })),
    products: products.map((product, sort_order) => {
      const category = categories.find(({ id }) => id === product.categoryId);
      return {
        id: productId(product.id),
        category_id: categoryId(product.categoryId),
        slug: product.slug,
        name: product.name,
        description: product.description,
        ...photoColumns(product.image),
        sort_order,
        is_active: true,
        is_available: product.isAvailable,
        is_featured: product.isFeatured,
        is_best_seller: product.isBestSeller,
        kind: product.comboItems.length > 0 ? "combo" : "simple",
        // Vazio herda a da categoria.
        scene: product.sceneId === category?.sceneId ? null : product.sceneId,
        price_cents: product.priceCents,
        promo_price_cents: product.promoPriceCents,
        promo_starts_at: null,
        promo_ends_at: null,
        badge: product.badge,
        created_at,
      };
    }),
    optionGroups: groups.map((group) => ({
      id: groupId(group.id),
      name: group.name,
      kind: group.kind,
      min_select: group.minSelect,
      max_select: group.maxSelect,
      created_at,
    })),
    options: groups.flatMap((group) =>
      group.options.map((option, sort_order) => ({
        id: demoId("product_options", option.id),
        group_id: groupId(group.id),
        name: option.name,
        price_cents: option.priceCents,
        max_quantity: option.maxQuantity,
        is_available: option.isAvailable,
        ...photoColumns(option.image),
        sort_order,
        created_at,
      })),
    ),
    groupLinks: products.flatMap((product) =>
      product.optionGroups.map((group, sort_order) => ({
        product_id: productId(product.id),
        group_id: groupId(group.id),
        sort_order,
        created_at,
      })),
    ),
    comboItems: products.flatMap((product) =>
      product.comboItems.map((item, sort_order) => ({
        combo_id: productId(product.id),
        product_id: productId(item.productId),
        quantity: item.quantity,
        sort_order,
        created_at,
      })),
    ),
  };

  // O que cada endereço de botão aponta.
  const targets = new Map<
    string,
    { product_id?: string; category_id?: string }
  >([
    ...products.map(
      ({ id, slug }) =>
        [`/produto/${slug}`, { product_id: productId(id) }] as const,
    ),
    ...categories.map(
      ({ id, slug }) =>
        [
          `/cardapio?categoria=${slug}`,
          { category_id: categoryId(id) },
        ] as const,
    ),
  ]);
  const follow = ({ href }: SlideLink) => {
    const target = targets.get(href);
    if (!target) {
      throw new Error(`Botão de slide para endereço que não existe: ${href}`);
    }
    return target;
  };

  const slides = showcase.map((slide, sort_order) => {
    const target = {
      ...follow(slide.primary),
      ...(slide.secondary && follow(slide.secondary)),
    };
    const product = catalog.products.find(({ id }) => id === target.product_id);
    // A mesma foto do produto fica vazia: o banco já usa a dele.
    const isProductPhoto = product?.image_path === photoPath(slide.image.src);

    return {
      id: demoId("featured_slides", slide.id),
      scene: slide.sceneId,
      eyebrow: slide.eyebrow,
      title: slide.title,
      description: slide.description,
      ...photoColumns(isProductPhoto ? null : slide.image),
      sort_order,
      is_active: true,
      product_id: null,
      category_id: null,
      ...target,
      primary_label: slide.primary.label,
      secondary_label: slide.secondary?.label ?? null,
      ingredients: slide.ingredients.map(({ image, ...adjustments }) => ({
        path: photoPath(image.src),
        width: image.width,
        height: image.height,
        ...adjustments,
      })),
      particles: slide.particles.map(({ src, width, height }) => ({
        path: photoPath(src),
        width,
        height,
      })),
      created_at,
    };
  });

  return {
    catalog,
    slides,
    settings: {
      id: true,
      is_demo: demoRestaurant.isDemo,
      // Sem marca no banco, vale a de config/brand.ts.
      name: null,
      description: null,
      logo_path: null,
      logo_width: null,
      logo_height: null,
      phone: demoRestaurant.phone,
      whatsapp: demoRestaurant.whatsapp,
      address: demoRestaurant.address,
      pickup_minutes: demoRestaurant.pickupMinutes,
      time_zone: operation.timeZone,
      operation_mode: operation.mode,
      city_cep_ranges: delivery.cityCepRanges,
      default_fee_cents: delivery.defaultFeeCents,
      default_min_order_cents: delivery.defaultMinOrderCents,
      accepts_pickup: demoRestaurant.acceptsPickup,
      payments: demoRestaurant.payments,
      // Os padrões da migration: a demonstração não agenda.
      scheduling_enabled: false,
      scheduling_max_days: 2,
      created_at,
    },
    hours: operation.shifts.map(({ weekday, opensAt, closesAt }) => ({
      id: demoId("business_hours", `${weekday} ${opensAt}`),
      weekday,
      opens_at: `${opensAt}:00`,
      closes_at: `${closesAt}:00`,
      created_at,
    })),
    zones: delivery.zones.map((zone, sort_order) => ({
      id: demoId("delivery_zones", zone.id),
      name: zone.name,
      neighborhoods: zone.neighborhoods,
      cep_ranges: zone.cepRanges,
      fee_cents: zone.feeCents,
      min_order_cents: zone.minOrderCents,
      eta_minutes: zone.etaMinutes,
      sort_order,
      is_active: zone.isActive,
      created_at,
    })),
  };
}
