"use server";

import { updateTag } from "next/cache";
import { z } from "zod";
import { cacheTags } from "@/config/cache-tags";
import { comboSchema, type ComboForm } from "@/lib/validations/combo";
import {
  answer,
  EMPTY_PERIOD,
  insertMenuItem,
  isEmptyPeriod,
  menuRefusal,
  toMenuRow,
  type MenuRow,
} from "@/services/panel-menu-item";
import { INVALID_INPUT, savePanel } from "@/services/panel-save";
import { confirmPhoto, removeOldPhoto } from "@/services/photos";
import type { createClient } from "@/lib/supabase/server";
import type { Json } from "@/types/database";
import type { SaveResult } from "@/types/panel";

type Client = Awaited<ReturnType<typeof createClient>>["supabase"];

const GONE = "Este combo não existe mais. Recarregue a página.";

const idSchema = z.uuid();

async function toRow(supabase: Client, form: ComboForm) {
  return {
    ...(await toMenuRow(supabase, form)),
    items: form.items.map(({ productId, quantity }) => ({
      product_id: productId,
      quantity,
    })),
  };
}

const save = (supabase: Client, combo: Record<string, Json>) =>
  supabase.rpc("save_combo", { combo });

/** O erro do banco como texto da tela; o que não for conhecido é lançado. */
function refusal(error: { code?: string; message: string }) {
  const known = menuRefusal(error);
  if (known) return known;
  if (error.code === "P0002") return answer(GONE);
  if (error.code === "23503" && error.message.includes("combo_items_product_id")) {
    return answer("Um dos produtos não existe mais. Recarregue a página.", "items");
  }
  // O gatilho (outro combo) e a constraint (o próprio combo).
  if (
    error.code === "23514" &&
    (error.message.includes("item de outro combo") ||
      error.message.includes("combo_items_distinct_check"))
  ) {
    return answer("Um combo não pode ter outro combo dentro.", "items");
  }
  throw error;
}

export async function createCombo(
  input: ComboForm,
): Promise<SaveResult<keyof ComboForm, { id: string }>> {
  return savePanel(comboSchema, input, async (form, supabase) => {
    const row = await toRow(supabase, form);
    if (isEmptyPeriod(row)) return EMPTY_PERIOD;

    const problem = await confirmPhoto(supabase, "produtos", form.photo, null);
    if (problem) return { ok: false, error: problem, field: "photo" };

    return insertMenuItem(
      supabase,
      { name: row.name, fallback: "combo" },
      (slug) => save(supabase, { ...row, slug }),
      refusal,
    );
  });
}

/** O endereço não muda na edição, e produto simples não se edita aqui. */
export async function updateCombo(
  id: string,
  input: ComboForm,
): Promise<SaveResult<keyof ComboForm>> {
  return savePanel(comboSchema, input, async (form, supabase) => {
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
    if (current.data?.kind !== "combo") return { ok: false, error: GONE };
    const { slug, image_path }: Pick<MenuRow, "image_path"> & { slug: string } =
      current.data;

    const row = await toRow(supabase, form);
    if (isEmptyPeriod(row)) return EMPTY_PERIOD;

    const problem = await confirmPhoto(supabase, "produtos", form.photo, image_path);
    if (problem) return { ok: false, error: problem, field: "photo" };

    const { error } = await save(supabase, { ...row, id, slug });
    if (error) return refusal(error);

    updateTag(cacheTags.catalog);
    await removeOldPhoto(supabase, image_path, row.image_path);
    return { ok: true, data: null };
  });
}

/** Os itens saem em cascata; os slides que levam a ele perdem o destino. */
export async function deleteCombo(id: string): Promise<SaveResult> {
  return savePanel(idSchema, id, async (id, supabase) => {
    const current = await supabase
      .from("products")
      .select("kind, image_path")
      .eq("id", id)
      .maybeSingle();
    if (current.error) throw current.error;
    if (current.data) {
      if (current.data.kind !== "combo") {
        return { ok: false, error: "Este produto não é um combo." };
      }
      const { error } = await supabase
        .from("products")
        .delete()
        .eq("id", id)
        .eq("kind", "combo");
      if (error) throw error;
      updateTag(cacheTags.catalog);
      await removeOldPhoto(supabase, current.data.image_path, null);
    }
    // Sem linha, outra pessoa apagou antes.
    else updateTag(cacheTags.catalog);
    return { ok: true, data: null };
  });
}
