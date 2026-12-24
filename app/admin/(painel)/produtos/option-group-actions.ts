"use server";

import { updateTag } from "next/cache";
import { z } from "zod";
import { cacheTags } from "@/config/cache-tags";
import { inUseByText } from "@/lib/panel/option-groups";
import {
  OPTION_NAME_MAX,
  optionGroupSchema,
  withSem,
  type OptionGroupForm,
} from "@/lib/validations/option-group";
import { sortRows } from "@/services/db/shared-rows";
import { INVALID_INPUT, savePanel } from "@/services/panel-save";
import { confirmPhoto, removeOldPhoto } from "@/services/photos";
import type { createClient } from "@/lib/supabase/server";
import type { SaveResult } from "@/types/panel";

type Client = Awaited<ReturnType<typeof createClient>>["supabase"];

const STALE = "Este grupo mudou em outro aparelho. Recarregue a página.";

const idSchema = z.uuid();

/** O grupo como está no banco, ou null se já saiu. */
async function readGroup(supabase: Client, id: string) {
  const { data, error } = await supabase
    .from("product_option_groups")
    .select("kind, product_options(id, name, image_path)")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data;
}

/** As fotos que nenhuma opção do grupo usa mais; quem decide se saem é o serviço. */
async function removePhotos(
  supabase: Client,
  options: { image_path: string | null }[],
  kept: Set<string | undefined>,
) {
  const paths = new Set(options.map(({ image_path }) => image_path));
  for (const path of paths) {
    if (path && !kept.has(path)) await removeOldPhoto(supabase, path, null);
  }
}

/**
 * `id` null cria. Erro de uma opção vai no campo `options`, com o nome dela no
 * texto.
 */
export async function saveOptionGroup(
  id: string | null,
  input: OptionGroupForm,
): Promise<SaveResult<keyof OptionGroupForm, { id: string }>> {
  return savePanel(optionGroupSchema, input, async (form, supabase) => {
    // Fora do schema: o id não é campo do formulário.
    if (id !== null && !idSchema.safeParse(id).success) {
      return { ok: false, error: INVALID_INPUT };
    }
    const current = id === null ? null : await readGroup(supabase, id);
    if (id !== null && !current) return { ok: false, error: STALE };
    // A espécie não muda: a tela teria normalizado as opções por outra regra.
    if (current && current.kind !== form.kind) {
      return {
        ok: false,
        error: "O tipo de um grupo não muda. Crie outro grupo.",
        field: "kind",
      };
    }

    const old = current?.product_options ?? [];
    const byId = new Map(old.map((option) => [option.id, option]));
    const options = [];
    for (const option of form.options) {
      const before = option.id === null ? undefined : byId.get(option.id);
      // Opção de outro grupo, ou que já saiu deste.
      if (option.id !== null && !before) return { ok: false, error: STALE };

      // Nome que não mudou fica: há retirada sem "Sem", como "Menos doce".
      const name =
        form.kind !== "removal" || before?.name === option.name
          ? option.name
          : withSem(option.name);
      const refuse = (problem: string) => ({
        ok: false as const,
        error: `${option.name}: ${problem}`,
        field: "options" as const,
      });
      if (name.length > OPTION_NAME_MAX) {
        return refuse(
          `Use um nome com até ${OPTION_NAME_MAX} letras, contando o “Sem ”`,
        );
      }
      const problem = await confirmPhoto(
        supabase,
        "opcoes",
        option.photo,
        before?.image_path ?? null,
      );
      if (problem) return refuse(problem);

      options.push({
        id: option.id,
        name,
        price_cents: option.priceCents,
        max_quantity: option.maxQuantity,
        is_available: option.isAvailable,
        image_path: option.photo?.path ?? null,
        image_width: option.photo?.width ?? null,
        image_height: option.photo?.height ?? null,
      });
    }

    const { data, error } = await supabase.rpc("save_option_group", {
      option_group: {
        ...(id !== null && { id }),
        name: form.name,
        kind: form.kind,
        min_select: form.minSelect,
        max_select: form.maxSelect,
        options,
      },
    });
    if (error?.code === "P0002") return { ok: false, error: STALE };
    if (error) throw error;

    updateTag(cacheTags.catalog);
    const kept = new Set(form.options.map((option) => option.photo?.path));
    await removePhotos(supabase, old, kept);
    return { ok: true, data: { id: data } };
  });
}

export async function deleteOptionGroup(id: string): Promise<SaveResult> {
  return savePanel(idSchema, id, async (id, supabase) => {
    // Lidas antes: as opções saem junto com o grupo.
    const current = await readGroup(supabase, id);
    const { error } = await supabase
      .from("product_option_groups")
      .delete()
      .eq("id", id);

    if (!error) {
      updateTag(cacheTags.catalog);
      await removePhotos(supabase, current?.product_options ?? [], new Set());
      return { ok: true, data: null };
    }
    // 23503: há produtos ligados a ele.
    if (error.code !== "23503") throw error;

    const links = await supabase
      .from("product_option_group_links")
      .select("products(name, sort_order, created_at)")
      .eq("group_id", id);
    if (links.error || !links.data.length) throw links.error ?? error;

    const products = sortRows(links.data.map((link) => link.products));
    return { ok: false, error: inUseByText(products.map(({ name }) => name)) };
  });
}
