"use server";

import { updateTag } from "next/cache";
import { z } from "zod";
import { cacheTags } from "@/config/cache-tags";
import { savePanel } from "@/services/panel-save";
import { removeOldPhoto } from "@/services/photos";
import type { Json } from "@/types/database";
import type { SaveResult } from "@/types/panel";

const GONE = "Este slide não existe mais. Recarregue a página.";
const STALE = "A lista mudou em outro aparelho. Recarregue a página.";

const idSchema = z.uuid();

function saved() {
  updateTag(cacheTags.showcase);
  return { ok: true as const, data: null };
}

export async function setSlideVisible(
  id: string,
  isActive: boolean,
): Promise<SaveResult> {
  const schema = z.tuple([idSchema, z.boolean()]);
  return savePanel(schema, [id, isActive], async ([id, isActive], supabase) => {
    const { data, error } = await supabase
      .from("featured_slides")
      .update({ is_active: isActive })
      .eq("id", id)
      .select("id");
    if (error) throw error;
    return data.length ? saved() : { ok: false, error: GONE };
  });
}

export async function sortSlides(ids: string[]): Promise<SaveResult> {
  return savePanel(z.array(idSchema), ids, async (ids, supabase) => {
    const { error } = await supabase.rpc("save_sort_order", {
      target: "featured_slides",
      ids,
    });
    if (error?.code === "P0002") return { ok: false, error: STALE };
    if (error) throw error;
    return saved();
  });
}

const paths = (list: Json) =>
  (Array.isArray(list) ? list : []).flatMap((piece) => {
    const path = (piece as { path?: unknown } | null)?.path;
    return typeof path === "string" ? [path] : [];
  });

/** As fotos saem depois da linha, e só as que mais ninguém usa. */
export async function deleteSlide(id: string): Promise<SaveResult> {
  return savePanel(idSchema, id, async (id, supabase) => {
    // O `select` do delete devolve o que saiu; nada, se outro apagou antes.
    const { data, error } = await supabase
      .from("featured_slides")
      .delete()
      .eq("id", id)
      .select("image_path, ingredients, particles");
    if (error) throw error;

    const result = saved();
    const photos = new Set(
      data.flatMap((row) => [
        ...(row.image_path ? [row.image_path] : []),
        ...paths(row.ingredients),
        ...paths(row.particles),
      ]),
    );
    for (const path of photos) await removeOldPhoto(supabase, path, null);
    return result;
  });
}
