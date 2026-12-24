"use server";

import { updateTag } from "next/cache";
import { z } from "zod";
import { cacheTags } from "@/config/cache-tags";
import { toInstant } from "@/lib/calculations/local-time";
import { freeSlug, toSlug } from "@/lib/catalog/slug";
import { copyName, inComboText } from "@/lib/panel/products";
import { productSchema, type ProductForm } from "@/lib/validations/product";
import { INVALID_INPUT, savePanel } from "@/services/panel-save";
import { confirmPhoto, removeOldPhoto } from "@/services/photos";
import type { createClient } from "@/lib/supabase/server";
import type { Json, Tables } from "@/types/database";
import type { SaveResult } from "@/types/panel";

type Client = Awaited<ReturnType<typeof createClient>>["supabase"];

/** O que `save_product` recebe: todos os campos, menos o id e a ordem. */
type ProductRow = Omit<
  Tables<"products">,
  "id" | "slug" | "kind" | "sort_order" | "created_at"
> & { group_ids: string[] };

const SLUG_ATTEMPTS = 5;
const GONE = "Este produto não existe mais. Recarregue a página.";
const STALE = "A lista mudou em outro aparelho. Recarregue a página.";

const idSchema = z.uuid();

function saved() {
  updateTag(cacheTags.catalog);
  return { ok: true as const, data: null };
}

/** Os textos de data viram instantes no fuso do restaurante. */
async function toRow(supabase: Client, form: ProductForm): Promise<ProductRow> {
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
    group_ids: form.groupIds,
  };
}

/** Horas que não existem podem juntar o início e o fim: confere nos instantes. */
const isEmptyPeriod = ({ promo_starts_at: from, promo_ends_at: to }: ProductRow) =>
  from !== null && to !== null && Date.parse(to) <= Date.parse(from);

const EMPTY_PERIOD = {
  ok: false as const,
  error: "O fim precisa ser depois do início",
  field: "promoEndsAt" as const,
};

const save = (supabase: Client, product: Record<string, Json>) =>
  supabase.rpc("save_product", { product });

/** O erro do banco como texto da tela; o que não for conhecido é lançado. */
function refusal(error: { code?: string; message: string }) {
  const answer = (error: string, field?: keyof ProductForm) => ({
    ok: false as const,
    error,
    ...(field && { field }),
  });

  if (error.code === "P0002") return answer(GONE);
  if (error.code === "23503") {
    return error.message.includes("category_id")
      ? answer("Esta categoria não existe mais. Escolha outra.", "categoryId")
      : answer("Um dos grupos de opções não existe mais. Recarregue a página.", "groupIds");
  }
  if (error.code === "23514" && error.message.includes("promo")) {
    return answer("Confira o preço promocional e as datas", "promoPriceCents");
  }
  throw error;
}

/** Grava um produto novo, no fim da ordem, com o endereço tirado do nome. */
async function insertProduct(supabase: Client, row: ProductRow) {
  const base = toSlug(row.name) || "produto";
  // Só os parecidos: a lista toda passaria do limite de linhas da API.
  const current = await supabase
    .from("products")
    .select("slug")
    .like("slug", `${base}%`);
  if (current.error) throw current.error;
  const taken = current.data.map(({ slug }) => slug);

  for (let attempt = 1; ; attempt++) {
    const slug = freeSlug(base, taken, "produto");
    const { data, error } = await save(supabase, { ...row, slug });
    if (!error) {
      updateTag(cacheTags.catalog);
      return { ok: true as const, data: { id: data } };
    }
    // 23505: outra pessoa pegou o endereço entre a leitura e a gravação.
    if (error.code !== "23505" || attempt === SLUG_ATTEMPTS) return refusal(error);
    taken.push(slug);
  }
}

export async function createProduct(
  input: ProductForm,
): Promise<SaveResult<keyof ProductForm, { id: string }>> {
  return savePanel(productSchema, input, async (form, supabase) => {
    const row = await toRow(supabase, form);
    if (isEmptyPeriod(row)) return EMPTY_PERIOD;

    const problem = await confirmPhoto(supabase, "produtos", form.photo, null);
    if (problem) return { ok: false, error: problem, field: "photo" };

    return insertProduct(supabase, row);
  });
}

/** O endereço não muda na edição, e combo não se edita aqui. */
export async function updateProduct(
  id: string,
  input: ProductForm,
): Promise<SaveResult<keyof ProductForm>> {
  return savePanel(productSchema, input, async (form, supabase) => {
    // Fora do schema: o id não é campo do formulário.
    if (!idSchema.safeParse(id).success) {
      return { ok: false, error: INVALID_INPUT };
    }
    const current = await supabase
      .from("products")
      .select("slug, image_path, kind")
      .eq("id", id)
      .maybeSingle();
    if (current.error) throw current.error;
    if (current.data?.kind !== "simple") return { ok: false, error: GONE };
    const { slug, image_path } = current.data;

    const row = await toRow(supabase, form);
    if (isEmptyPeriod(row)) return EMPTY_PERIOD;

    const problem = await confirmPhoto(supabase, "produtos", form.photo, image_path);
    if (problem) return { ok: false, error: problem, field: "photo" };

    const { error } = await save(supabase, { ...row, id, slug });
    if (error) return refusal(error);

    const result = saved();
    await removeOldPhoto(supabase, image_path, row.image_path);
    return result;
  });
}

/** Grava uma coluna só; vale para produto e combo. */
async function setFlag(
  id: string,
  column: "is_active" | "is_available",
  value: boolean,
): Promise<SaveResult> {
  const schema = z.tuple([idSchema, z.boolean()]);
  return savePanel(schema, [id, value], async ([id, value], supabase) => {
    const { data, error } = await supabase
      .from("products")
      .update(column === "is_active" ? { is_active: value } : { is_available: value })
      .eq("id", id)
      .select("id");
    if (error) throw error;
    return data.length ? saved() : { ok: false, error: GONE };
  });
}

export async function setProductAvailable(
  id: string,
  isAvailable: boolean,
): Promise<SaveResult> {
  return setFlag(id, "is_available", isAvailable);
}

export async function setProductVisible(
  id: string,
  isActive: boolean,
): Promise<SaveResult> {
  return setFlag(id, "is_active", isActive);
}

export async function sortProducts(ids: string[]): Promise<SaveResult> {
  return savePanel(z.array(idSchema), ids, async (ids, supabase) => {
    const { error } = await supabase.rpc("save_sort_order", {
      target: "products",
      ids,
    });
    if (error?.code === "P0002") return { ok: false, error: STALE };
    if (error) throw error;
    return saved();
  });
}

export async function deleteProduct(id: string): Promise<SaveResult> {
  return savePanel(idSchema, id, async (id, supabase) => {
    const current = await supabase
      .from("products")
      .select("kind, image_path")
      .eq("id", id)
      .maybeSingle();
    if (current.error) throw current.error;
    // Outra pessoa apagou antes.
    if (!current.data) return saved();
    if (current.data.kind !== "simple") {
      return { ok: false, error: "Este combo não se apaga aqui." };
    }

    const { error } = await supabase
      .from("products")
      .delete()
      .eq("id", id)
      .eq("kind", "simple");
    if (!error) {
      const result = saved();
      await removeOldPhoto(supabase, current.data.image_path, null);
      return result;
    }
    // 23503: é item de algum combo.
    if (error.code !== "23503") throw error;

    const combos = await supabase
      .from("combo_items")
      .select("products!combo_items_combo_id_fkey(name)")
      .eq("product_id", id);
    if (combos.error || !combos.data.length) throw combos.error ?? error;

    const names = combos.data.map(({ products }) => products.name);
    return { ok: false, error: inComboText(names.sort()) };
  });
}

/** A cópia sai do banco, escondida, e divide a foto com o original. */
export async function duplicateProduct(
  id: string,
): Promise<SaveResult<never, { id: string }>> {
  return savePanel(idSchema, id, async (id, supabase) => {
    const current = await supabase
      .from("products")
      .select("*, product_option_group_links(group_id, sort_order)")
      .eq("id", id)
      .order("sort_order", { referencedTable: "product_option_group_links" })
      .maybeSingle();
    if (current.error) throw current.error;
    if (current.data?.kind !== "simple") return { ok: false, error: GONE };

    const result = await insertProduct(supabase, {
      category_id: current.data.category_id,
      name: copyName(current.data.name),
      description: current.data.description,
      image_path: current.data.image_path,
      image_width: current.data.image_width,
      image_height: current.data.image_height,
      is_active: false,
      is_available: current.data.is_available,
      is_featured: current.data.is_featured,
      is_best_seller: current.data.is_best_seller,
      scene: current.data.scene,
      price_cents: current.data.price_cents,
      promo_price_cents: current.data.promo_price_cents,
      promo_starts_at: current.data.promo_starts_at,
      promo_ends_at: current.data.promo_ends_at,
      badge: current.data.badge,
      group_ids: current.data.product_option_group_links.map((link) => link.group_id),
    });
    // Aqui não há formulário: o erro vale para a ação inteira.
    return result.ok ? result : { ok: false, error: result.error };
  });
}
