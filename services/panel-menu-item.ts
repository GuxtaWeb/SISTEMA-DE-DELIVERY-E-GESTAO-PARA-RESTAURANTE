import "server-only";
import { updateTag } from "next/cache";
import { cacheTags } from "@/config/cache-tags";
import { toInstant } from "@/lib/calculations/local-time";
import { freeSlug, toSlug } from "@/lib/catalog/slug";
import type { createClient } from "@/lib/supabase/server";
import type { ProductForm } from "@/lib/validations/product";
import type { Tables } from "@/types/database";

/* O que as ações de produto e de combo fazem igual na tabela `products`. */

type Client = Awaited<ReturnType<typeof createClient>>["supabase"];

/** Todos os campos que `save_product` e `save_combo` pedem em comum. */
export type MenuRow = Omit<
  Tables<"products">,
  "id" | "slug" | "kind" | "sort_order" | "created_at"
>;

type MenuForm = Omit<ProductForm, "groupIds">;

const SLUG_ATTEMPTS = 5;

/** Os textos de data viram instantes no fuso do restaurante. */
export async function toMenuRow(
  supabase: Client,
  form: MenuForm,
): Promise<MenuRow> {
  const { photo, promoPriceCents } = form;
  let starts: string | null = null;
  let ends: string | null = null;

  if (promoPriceCents !== null && (form.promoStartsAt || form.promoEndsAt)) {
    const { data, error } = await supabase
      .from("restaurant_settings")
      .select("time_zone")
      .single();
    if (error) throw error;
    const instant = (local: string) =>
      local ? toInstant(local, data.time_zone).toISOString() : null;
    starts = instant(form.promoStartsAt);
    ends = instant(form.promoEndsAt);
  }

  return {
    category_id: form.categoryId,
    name: form.name,
    description: form.description,
    image_path: photo?.path ?? null,
    image_width: photo?.width ?? null,
    image_height: photo?.height ?? null,
    is_active: form.isActive,
    is_available: form.isAvailable,
    is_featured: form.isFeatured,
    is_best_seller: form.isBestSeller,
    scene: form.sceneId,
    price_cents: form.priceCents,
    promo_price_cents: promoPriceCents,
    promo_starts_at: starts,
    promo_ends_at: ends,
    badge: form.badge || null,
  };
}

/** Horas que não existem podem juntar o início e o fim: confere nos instantes. */
export const isEmptyPeriod = ({
  promo_starts_at: from,
  promo_ends_at: to,
}: MenuRow) =>
  from !== null && to !== null && Date.parse(to) <= Date.parse(from);

export const EMPTY_PERIOD = {
  ok: false as const,
  error: "O fim precisa ser depois do início",
  field: "promoEndsAt" as const,
};

export const answer = <Field extends string = never>(error: string, field?: Field) => ({
  ok: false as const,
  error,
  ...(field && { field }),
});

type DbError = { code?: string; message: string };

/** As recusas que os dois cadastros têm; null quando não é nenhuma delas. */
export function menuRefusal(error: DbError) {
  if (error.code === "23503" && error.message.includes("category_id")) {
    return answer("Esta categoria não existe mais. Escolha outra.", "categoryId");
  }
  if (error.code === "23514" && error.message.includes("promo")) {
    return answer("Confira o preço promocional e as datas", "promoPriceCents");
  }
  return null;
}

/** Grava um cadastro novo, no fim da ordem, com o endereço tirado do nome. */
export async function insertMenuItem<Refusal>(
  supabase: Client,
  { name, fallback }: { name: string; fallback: string },
  save: (slug: string) => PromiseLike<{ data: string | null; error: DbError | null }>,
  refusal: (error: DbError) => Refusal,
) {
  const base = toSlug(name) || fallback;
  // Só os parecidos: a lista toda passaria do limite de linhas da API.
  const current = await supabase
    .from("products")
    .select("slug")
    .like("slug", `${base}%`);
  if (current.error) throw current.error;
  const taken = current.data.map(({ slug }) => slug);

  for (let attempt = 1; ; attempt++) {
    const slug = freeSlug(base, taken, fallback);
    const { data, error } = await save(slug);
    if (!error) {
      updateTag(cacheTags.catalog);
      return { ok: true as const, data: { id: data! } };
    }
    // 23505: outra pessoa pegou o endereço entre a leitura e a gravação.
    if (error.code !== "23505" || attempt === SLUG_ATTEMPTS) return refusal(error);
    taken.push(slug);
  }
}
