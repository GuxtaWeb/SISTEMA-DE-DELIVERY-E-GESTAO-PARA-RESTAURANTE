import { z } from "zod";
import type { Catalog, Category, Picture, Product } from "@/types/catalog";
import type { Json, Tables } from "@/types/database";
import type { Slide, SlideIngredient, SlideLink } from "@/types/showcase";
import { parseList, photoUrl, sortRows, toPicture } from "./shared-rows";

/* Das linhas do banco para os slides do banner. */

export const pieceSchema = z.strictObject({
  path: z.string().regex(/\S/),
  width: z.int().positive(),
  height: z.int().positive(),
  scale: z.number().positive().optional(),
  rotation: z.number().optional(),
});

export function toShowcase(
  slides: Tables<"featured_slides">[],
  catalog: Catalog,
  supabaseUrl: string,
): Slide[] {
  const products = new Map(catalog.products.map((item) => [item.id, item]));
  const categories = new Map(catalog.categories.map((item) => [item.id, item]));

  return sortRows(slides).flatMap((row) => {
    const { image, buttons } = resolveSlide(
      row,
      toPicture("featured_slides", row, row.id, supabaseUrl),
      products,
      categories,
    );
    if (!image || !buttons) return [];

    return {
      id: row.id,
      sceneId: row.scene,
      eyebrow: row.eyebrow,
      title: row.title,
      description: row.description,
      image,
      ingredients: toIngredients(row.ingredients, "ingredients", row.id),
      particles: toIngredients(row.particles, "particles", row.id).map(
        ({ image }) => image,
      ),
      ...buttons,
    };
  });

  function toIngredients(
    list: Json,
    column: "ingredients" | "particles",
    row: string,
  ): SlideIngredient[] {
    const field = `featured_slides.${column}`;
    return parseList(pieceSchema, list, field, row).map(
      // `adjustments` só tem as chaves que vieram.
      ({ path, width, height, ...adjustments }) => ({
        image: { src: photoUrl(supabaseUrl, path), width, height },
        ...adjustments,
      }),
    );
  }
}

/**
 * O que a loja faz com um slide: a foto que usa e para onde ele leva. Sem uma
 * das duas, ele não aparece. O painel pergunta aqui para avisar o dono.
 */
export function resolveSlide(
  row: Pick<
    Tables<"featured_slides">,
    "product_id" | "category_id" | "primary_label" | "secondary_label"
  >,
  own: Picture | null,
  products: ReadonlyMap<string, Product>,
  categories: ReadonlyMap<string, Category>,
) {
  // Fora do catálogo é escondido: conta como sem destino.
  const product = products.get(row.product_id ?? "");
  const category = categories.get(row.category_id ?? "");
  return {
    image: own ?? product?.image ?? null,
    buttons: toButtons(row, product, category),
  };
}

/** Null quando não sobra para onde levar. */
function toButtons(
  row: Pick<
    Tables<"featured_slides">,
    "product_id" | "primary_label" | "secondary_label"
  >,
  product: Product | undefined,
  category: Category | undefined,
): { primary: SlideLink; secondary: SlideLink | null } | null {
  const toCategory = (label: string | null): SlideLink | null =>
    category && label !== null
      ? { label, href: `/cardapio?categoria=${category.slug}` }
      : null;

  if (product) {
    return {
      primary: { label: row.primary_label, href: `/produto/${product.slug}` },
      secondary: toCategory(row.secondary_label),
    };
  }

  // Se havia produto, o primeiro texto fala dele e não serve à categoria.
  const primary = toCategory(
    row.secondary_label ??
      (row.product_id === null ? row.primary_label : null),
  );
  return primary && { primary, secondary: null };
}
