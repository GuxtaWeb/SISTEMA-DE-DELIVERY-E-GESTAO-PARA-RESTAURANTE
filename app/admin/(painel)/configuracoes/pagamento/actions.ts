"use server";

import { updateTag } from "next/cache";
import { cacheTags } from "@/config/cache-tags";
import { refusedSave } from "@/lib/panel/save";
import { paymentSchema } from "@/lib/validations/payment";
import { savePanel } from "@/services/panel-save";
import { savePayment } from "@/services/settings";
import type { SaveResult } from "@/types/panel";
import type { PaymentForm } from "@/types/settings";

export async function savePaymentAction(
  form: PaymentForm,
): Promise<SaveResult<keyof PaymentForm, PaymentForm>> {
  const result = await savePanel(paymentSchema, form, async (values, supabase) => {
    const saved = await savePayment(supabase, values);
    if (typeof saved === "string") return refusedSave(saved);
    updateTag(cacheTags.settings);
    return { ok: true, data: saved };
  });
  // O campo vem do caminho do Zod, que é o do formulário, e não o das colunas.
  return result as SaveResult<keyof PaymentForm, PaymentForm>;
}
