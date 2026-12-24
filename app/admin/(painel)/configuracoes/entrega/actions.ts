"use server";

import { updateTag } from "next/cache";
import { cacheTags } from "@/config/cache-tags";
import { refusedSave } from "@/lib/panel/save";
import { deliverySchema } from "@/lib/validations/delivery";
import { hasActiveZone } from "@/services/panel-delivery";
import { savePanel } from "@/services/panel-save";
import { saveDelivery } from "@/services/settings";
import type { SaveResult } from "@/types/panel";
import type { DeliveryForm } from "@/types/settings";

const NOTHING_LEFT =
  "Sem retirada, a loja precisa entregar. Ative uma região de entrega antes de desligar a retirada.";

export async function saveDeliveryAction(
  form: DeliveryForm,
): Promise<SaveResult<keyof DeliveryForm, DeliveryForm>> {
  const result = await savePanel(deliverySchema, form, async (values, supabase) => {
    if (!values.accepts_pickup && !(await hasActiveZone(supabase))) {
      // O campo é o do formulário, e não o da coluna.
      return { ok: false, error: NOTHING_LEFT, field: "acceptsPickup" as never };
    }
    const saved = await saveDelivery(supabase, values);
    if (typeof saved === "string") return refusedSave(saved);
    updateTag(cacheTags.settings);
    return { ok: true, data: saved };
  });
  // O campo vem do caminho do Zod, que é o do formulário, e não o das colunas.
  return result as SaveResult<keyof DeliveryForm, DeliveryForm>;
}
