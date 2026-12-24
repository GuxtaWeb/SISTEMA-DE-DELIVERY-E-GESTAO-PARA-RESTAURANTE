"use server";

import { updateTag } from "next/cache";
import { z } from "zod";
import { cacheTags } from "@/config/cache-tags";
import { zoneSchema } from "@/lib/validations/delivery";
import { INVALID_INPUT, savePanel } from "@/services/panel-save";
import { isLastDelivery } from "@/services/panel-delivery";
import type { SaveResult } from "@/types/panel";
import type { ZoneForm } from "@/types/settings";

const GONE = "Esta região não existe mais. Recarregue a página.";
const STALE = "A lista mudou em outro aparelho. Recarregue a página.";
const LAST =
  "Esta é a única região ativa, e a retirada está desligada. Ligue a retirada ou ative outra região antes.";

const idSchema = z.uuid();

function saved() {
  updateTag(cacheTags.delivery);
  return { ok: true as const, data: null };
}

/** Vai para o fim da lista. */
export async function createZone(
  input: ZoneForm,
): Promise<SaveResult<keyof ZoneForm, { id: string }>> {
  const result = await savePanel(zoneSchema, input, async (zone, supabase) => {
    const current = await supabase.from("delivery_zones").select("sort_order");
    if (current.error) throw current.error;
    const last = Math.max(-1, ...current.data.map((row) => row.sort_order));

    const { data, error } = await supabase
      .from("delivery_zones")
      .insert({ ...zone, sort_order: last + 1 })
      .select("id")
      .single();
    if (error) throw error;
    updateTag(cacheTags.delivery);
    return { ok: true, data };
  });
  // O campo vem do caminho do Zod, que é o do formulário, e não o das colunas.
  return result as SaveResult<keyof ZoneForm, { id: string }>;
}

export async function updateZone(
  id: string,
  input: ZoneForm,
): Promise<SaveResult<keyof ZoneForm>> {
  const result = await savePanel(zoneSchema, input, async (zone, supabase) => {
    // Fora do schema: o id não é campo do formulário.
    if (!idSchema.safeParse(id).success) {
      return { ok: false, error: INVALID_INPUT };
    }
    if (!zone.is_active && (await isLastDelivery(supabase, id))) {
      return { ok: false, error: LAST, field: "isActive" as never };
    }
    const { data, error } = await supabase
      .from("delivery_zones")
      .update(zone)
      .eq("id", id)
      .select("id");
    if (error) throw error;
    return data.length ? saved() : { ok: false, error: GONE };
  });
  return result as SaveResult<keyof ZoneForm>;
}

export async function setZoneActive(
  id: string,
  isActive: boolean,
): Promise<SaveResult> {
  const schema = z.tuple([idSchema, z.boolean()]);
  return savePanel(schema, [id, isActive], async ([id, isActive], supabase) => {
    if (!isActive && (await isLastDelivery(supabase, id))) {
      return { ok: false, error: LAST };
    }
    const { data, error } = await supabase
      .from("delivery_zones")
      .update({ is_active: isActive })
      .eq("id", id)
      .select("id");
    if (error) throw error;
    return data.length ? saved() : { ok: false, error: GONE };
  });
}

export async function sortZones(ids: string[]): Promise<SaveResult> {
  return savePanel(z.array(idSchema), ids, async (ids, supabase) => {
    const { error } = await supabase.rpc("save_sort_order", {
      target: "delivery_zones",
      ids,
    });
    if (error?.code === "P0002") return { ok: false, error: STALE };
    if (error) throw error;
    return saved();
  });
}

export async function deleteZone(id: string): Promise<SaveResult> {
  return savePanel(idSchema, id, async (id, supabase) => {
    if (await isLastDelivery(supabase, id)) return { ok: false, error: LAST };
    // Nenhuma linha apagada também é ok: outra pessoa apagou antes.
    const { error } = await supabase
      .from("delivery_zones")
      .delete()
      .eq("id", id);
    if (error) throw error;
    return saved();
  });
}
