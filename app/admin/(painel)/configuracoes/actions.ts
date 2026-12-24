"use server";

import { updateTag } from "next/cache";
import { cacheTags } from "@/config/cache-tags";
import { SAVE_FAILED, SESSION_EXPIRED } from "@/lib/panel/save";
import {
  modeSchema,
  settingsSchema,
  weekSchema,
} from "@/lib/validations/settings";
import { savePanel } from "@/services/panel-save";
import {
  saveMode,
  saveSettings,
  saveWeek,
  type WriteResult,
} from "@/services/settings";
import type { SaveResult } from "@/types/panel";
import type { OperationMode, Shift } from "@/types/restaurant";
import type { SettingsForm } from "@/types/settings";

const REFUSALS: Record<Exclude<WriteResult, "ok">, string> = {
  not_admin: SESSION_EXPIRED,
  overlap: "Há um turno por cima do outro. Confira os horários.",
  invalid: "Não deu para salvar. Confira o que foi digitado.",
  failed: SAVE_FAILED,
};

const refused = (reason: Exclude<WriteResult, "ok">) => ({
  ok: false as const,
  error: REFUSALS[reason],
});

export async function saveSettingsAction(
  form: SettingsForm,
): Promise<SaveResult<keyof SettingsForm, SettingsForm>> {
  const result = await savePanel(
    settingsSchema,
    form,
    async (values, supabase, { url }) => {
      const saved = await saveSettings(supabase, url, values);
      if (typeof saved === "string") return refused(saved);
      if ("photoError" in saved) {
        return { ok: false, error: saved.photoError, field: "logo" };
      }
      updateTag(cacheTags.settings);
      return { ok: true, data: saved };
    },
  );
  // O campo vem do caminho do Zod, que é o do formulário, e não o das colunas.
  return result as SaveResult<keyof SettingsForm, SettingsForm>;
}

export async function saveWeekAction(
  shifts: Shift[],
): Promise<SaveResult<never, Shift[]>> {
  return savePanel(weekSchema, shifts, async (week, supabase) => {
    const result = await saveWeek(supabase, week);
    if (result !== "ok") return refused(result);
    updateTag(cacheTags.settings);
    // Na ordem em que a leitura devolve.
    const data = week.toSorted(
      (a, b) => a.weekday - b.weekday || a.opensAt.localeCompare(b.opensAt),
    );
    return { ok: true, data };
  });
}

export async function setModeAction(
  mode: OperationMode,
): Promise<SaveResult<never, OperationMode>> {
  return savePanel(modeSchema, mode, async (wanted, supabase) => {
    // Card 9: "não abre com cadastro faltando" entra aqui, e só aqui.
    const result = await saveMode(supabase, wanted);
    if (result !== "ok") return refused(result);
    updateTag(cacheTags.settings);
    return { ok: true, data: wanted };
  });
}
