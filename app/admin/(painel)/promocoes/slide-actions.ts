"use server";

import { updateTag } from "next/cache";
import { z } from "zod";
import { cacheTags } from "@/config/cache-tags";
import {
  SLIDE_PHOTO_NEEDED,
  slideSchema,
  type SlideForm,
} from "@/lib/validations/slide";
import { INVALID_INPUT, savePanel } from "@/services/panel-save";
import { confirmPhoto, removeOldPhoto } from "@/services/photos";
import type { createClient } from "@/lib/supabase/server";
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

type Client = Awaited<ReturnType<typeof createClient>>["supabase"];

type Stored = {
  path: string;
  width: number;
  height: number;
  scale?: number;
  rotation?: number;
};

const stored = (list: Json) =>
  (Array.isArray(list) ? list : []) as unknown as Stored[];

/** O que já está gravado: é de onde vêm as medidas das fotos antigas. */
async function readCurrent(supabase: Client) {
  const { data, error } = await supabase
    .from("featured_slides")
    .select("id, sort_order, image_path, image_width, image_height, ingredients");
  if (error) throw error;
  return data;
}

type Current = Awaited<ReturnType<typeof readCurrent>>;

/**
 * Confere as fotos e monta a linha. A recusa volta com o campo da tela; a foto
 * nova é conferida pelo conteúdo, e a antiga só vale se o banco já a usa.
 */
async function toRow(
  supabase: Client,
  form: SlideForm,
  slides: Current,
  own: Current[number] | undefined,
) {
  const refuse = (error: string, field: keyof SlideForm) => ({
    refusal: { ok: false as const, error, field },
  });
  const isProduct = form.target === "product";
  const { photo } = form;

  if (isProduct && !photo) {
    const { data, error } = await supabase
      .from("products")
      .select("image_path")
      .eq("id", form.productId)
      .maybeSingle();
    if (error) throw error;
    if (!data) return refuse("Este produto não existe mais. Escolha outro.", "productId");
    if (!data.image_path) return refuse(SLIDE_PHOTO_NEEDED, "photo");
  }

  const used = slides.flatMap((slide) => stored(slide.ingredients));
  const isNew = (path: string) => !used.some((piece) => piece.path === path);
  const fresh = form.ingredients.filter(({ path }) => isNew(path));
  const [photoProblem, ...problems] = await Promise.all([
    confirmPhoto(supabase, "banner", photo, own?.image_path ?? null),
    ...fresh.map((piece) => confirmPhoto(supabase, "banner", piece, null)),
  ]);
  if (photoProblem) return refuse(photoProblem, "photo");
  const problem = problems.find(Boolean);
  if (problem) return refuse(problem, "ingredients");

  const ingredients = form.ingredients.map(({ path, width, height, scale, rotation }) => {
    const known = used.filter((piece) => piece.path === path);
    // A mesma foto pode estar duas vezes com ajustes diferentes.
    const same =
      known.find(
        (piece) => (piece.scale ?? null) === scale && (piece.rotation ?? null) === rotation,
      ) ?? known[0];
    return same ? { ...same } : { path, width, height };
  });
  const isKept = photo !== null && photo.path === own?.image_path;
  const secondary = isProduct ? form.secondaryLabel : "";

  return {
    refusal: null,
    row: {
      scene: form.sceneId,
      eyebrow: form.eyebrow,
      title: [form.line1, form.line2].filter(Boolean),
      description: form.description,
      image_path: photo?.path ?? null,
      image_width: isKept ? own.image_width : (photo?.width ?? null),
      image_height: isKept ? own.image_height : (photo?.height ?? null),
      is_active: form.isActive,
      product_id: isProduct ? form.productId : null,
      // No slide de produto, a categoria só existe com o segundo botão.
      category_id: !isProduct || secondary ? form.categoryId : null,
      primary_label: form.primaryLabel,
      secondary_label: secondary || null,
      ingredients,
    },
  };
}

/** O erro do banco como texto da tela; o que não for conhecido é lançado. */
function refusal(error: { code?: string; message: string }) {
  const answer = (error: string, field: keyof SlideForm) => ({
    ok: false as const,
    error,
    field,
  });
  if (error.code === "23503" && error.message.includes("product_id")) {
    return answer("Este produto não existe mais. Escolha outro.", "productId");
  }
  if (error.code === "23503" && error.message.includes("category_id")) {
    return answer("Esta categoria não existe mais. Escolha outra.", "categoryId");
  }
  throw error;
}

export async function createSlide(
  input: SlideForm,
): Promise<SaveResult<keyof SlideForm, { id: string }>> {
  return savePanel(slideSchema, input, async (form, supabase) => {
    const slides = await readCurrent(supabase);
    const built = await toRow(supabase, form, slides, undefined);
    if (built.refusal) return built.refusal;

    const last = Math.max(-1, ...slides.map((slide) => slide.sort_order));
    const { data, error } = await supabase
      .from("featured_slides")
      .insert({ ...built.row, sort_order: last + 1 })
      .select("id")
      .single();
    if (error) return refusal(error);

    updateTag(cacheTags.showcase);
    return { ok: true, data };
  });
}

/** A ordem e as migalhas não mudam aqui. */
export async function updateSlide(
  id: string,
  input: SlideForm,
): Promise<SaveResult<keyof SlideForm>> {
  return savePanel(slideSchema, input, async (form, supabase) => {
    // Fora do schema: o id não é campo do formulário.
    if (!idSchema.safeParse(id).success) {
      return { ok: false, error: INVALID_INPUT };
    }
    const slides = await readCurrent(supabase);
    const own = slides.find((slide) => slide.id === id.toLowerCase());
    if (!own) return { ok: false, error: GONE };

    const built = await toRow(supabase, form, slides, own);
    if (built.refusal) return built.refusal;

    const { data, error } = await supabase
      .from("featured_slides")
      .update(built.row)
      .eq("id", id)
      .select("id");
    if (error) return refusal(error);
    if (!data.length) return { ok: false, error: GONE };

    const result = saved();
    await removeOldPhoto(supabase, own.image_path, built.row.image_path);
    const kept = new Set(paths(built.row.ingredients));
    for (const path of new Set(paths(own.ingredients))) {
      if (!kept.has(path)) await removeOldPhoto(supabase, path, null);
    }
    return result;
  });
}
