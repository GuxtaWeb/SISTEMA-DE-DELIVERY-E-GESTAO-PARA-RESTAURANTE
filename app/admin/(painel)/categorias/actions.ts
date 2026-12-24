"use server";

import { updateTag } from "next/cache";
import { z } from "zod";
import { cacheTags } from "@/config/cache-tags";
import { freeSlug, RESERVED_CATEGORY_SLUGS, toSlug } from "@/lib/catalog/slug";
import { categorySchema, type CategoryForm } from "@/lib/validations/category";
import { INVALID_INPUT, savePanel } from "@/services/panel-save";
import type { SaveResult } from "@/types/panel";

const SLUG_ATTEMPTS = 5;
const GONE = "Esta categoria não existe mais. Recarregue a página.";
const STALE = "A lista mudou em outro aparelho. Recarregue a página.";

const idSchema = z.uuid();

/** O endereço fica de fora: só a criação o grava. */
const toRow = ({ name, description, sceneId, isActive }: CategoryForm) => ({
  name,
  description,
  scene: sceneId,
  is_active: isActive,
});

function saved() {
  updateTag(cacheTags.catalog);
  return { ok: true as const, data: null };
}

export async function createCategory(
  input: CategoryForm,
): Promise<SaveResult<keyof CategoryForm, { id: string }>> {
  return savePanel(categorySchema, input, async (category, supabase) => {
    const current = await supabase.from("categories").select("slug, sort_order");
    if (current.error) throw current.error;

    const taken = [
      ...RESERVED_CATEGORY_SLUGS,
      ...current.data.map(({ slug }) => slug),
    ];
    const last = Math.max(-1, ...current.data.map((row) => row.sort_order));

    for (let attempt = 1; ; attempt++) {
      const slug = freeSlug(toSlug(category.name), taken, "categoria");
      const { data, error } = await supabase
        .from("categories")
        .insert({ ...toRow(category), slug, sort_order: last + 1 })
        .select("id")
        .single();
      if (!error) {
        updateTag(cacheTags.catalog);
        return { ok: true, data };
      }
      // 23505: outra pessoa pegou o endereço entre a leitura e a gravação.
      if (error.code !== "23505" || attempt === SLUG_ATTEMPTS) throw error;
      taken.push(slug);
    }
  });
}

/** Grava em uma categoria só; nenhuma linha quer dizer que ela já saiu. */
export async function updateCategory(
  id: string,
  input: CategoryForm,
): Promise<SaveResult<keyof CategoryForm>> {
  return savePanel(categorySchema, input, async (category, supabase) => {
    // Fora do schema: o id não é campo do formulário.
    if (!idSchema.safeParse(id).success) {
      return { ok: false, error: INVALID_INPUT };
    }
    const { data, error } = await supabase
      .from("categories")
      .update(toRow(category))
      .eq("id", id)
      .select("id");
    if (error) throw error;
    return data.length ? saved() : { ok: false, error: GONE };
  });
}

export async function setCategoryVisible(
  id: string,
  isActive: boolean,
): Promise<SaveResult> {
  const schema = z.tuple([idSchema, z.boolean()]);
  return savePanel(schema, [id, isActive], async ([id, isActive], supabase) => {
    const { data, error } = await supabase
      .from("categories")
      .update({ is_active: isActive })
      .eq("id", id)
      .select("id");
    if (error) throw error;
    return data.length ? saved() : { ok: false, error: GONE };
  });
}

export async function sortCategories(ids: string[]): Promise<SaveResult> {
  return savePanel(z.array(idSchema), ids, async (ids, supabase) => {
    const { error } = await supabase.rpc("save_sort_order", {
      target: "categories",
      ids,
    });
    if (error?.code === "P0002") return { ok: false, error: STALE };
    if (error) throw error;
    return saved();
  });
}

export async function deleteCategory(id: string): Promise<SaveResult> {
  return savePanel(idSchema, id, async (id, supabase) => {
    // Nenhuma linha apagada também é ok: outra pessoa apagou antes.
    const { error } = await supabase.from("categories").delete().eq("id", id);
    if (!error) return saved();
    // 23503: há produtos nela.
    if (error.code !== "23503") throw error;

    const products = await supabase
      .from("products")
      .select("id", { count: "exact", head: true })
      .eq("category_id", id);
    if (products.error || !products.count) throw products.error ?? error;

    const [some, them] =
      products.count === 1 ? ["1 produto", "o"] : [`${products.count} produtos`, "os"];
    return {
      ok: false,
      error: `Há ${some} nesta categoria. Mude-${them} de categoria ou apague-${them} antes.`,
    };
  });
}
