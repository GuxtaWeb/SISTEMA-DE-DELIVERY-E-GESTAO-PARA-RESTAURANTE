"use server";

import { updateTag } from "next/cache";
import type { z } from "zod";
import { cacheTags } from "@/config/cache-tags";
import {
  modeSchema,
  settingsSchema,
  weekSchema,
} from "@/lib/validations/settings";
import { getAdmin } from "@/services/auth";
import {
  saveMode,
  saveSettings,
  saveWeek,
  type WriteResult,
} from "@/services/settings";
import type { SaveResult } from "@/types/panel";
import type { OperationMode, Shift } from "@/types/restaurant";
import type { SettingsForm } from "@/types/settings";

const EXPIRED = "Sua entrada venceu. Entre de novo para salvar.";
const FAILED = "Não deu para salvar. Confira a internet e tente de novo.";

const REFUSALS: Record<Exclude<WriteResult, "ok">, string> = {
  not_admin: EXPIRED,
  overlap: "Há um turno por cima do outro. Confira os horários.",
  invalid: "Não deu para salvar. Confira o que foi digitado.",
  failed: FAILED,
};

const fail = (error: string) => ({ ok: false as const, error });

/** Null é pode gravar. Sem desvio: ele apagaria o que foi digitado. */
async function barred() {
  try {
    return (await getAdmin()) ? null : fail(EXPIRED);
  } catch {
    // `getAdmin` já registrou o motivo.
    return fail(FAILED);
  }
}

/** A mensagem do Zod para formato estranho não é para o dono. */
function explain({ code, message }: z.core.$ZodIssue): string {
  return code === "custom" || code === "too_big" || code === "invalid_format"
    ? message
    : "Não deu para entender o que foi enviado. Recarregue a tela.";
}

/** O serviço que lança (rede, loja sem banco) é uma falha como outra. */
async function write<Value>(save: () => Promise<Value>) {
  try {
    return await save();
  } catch (error) {
    const { code } = (error ?? {}) as { code?: string };
    console.error("Não deu para gravar as configurações.", { code });
    return "failed" as const;
  }
}

export async function saveSettingsAction(
  form: SettingsForm,
): Promise<SaveResult<keyof SettingsForm, SettingsForm>> {
  const refused = await barred();
  if (refused) return refused;

  const parsed = settingsSchema.safeParse(form);
  if (!parsed.success) {
    const [issue] = parsed.error.issues;
    return {
      ...fail(explain(issue)),
      field: issue.path[0] as keyof SettingsForm | undefined,
    };
  }

  const saved = await write(() => saveSettings(parsed.data));
  if (typeof saved === "string") return fail(REFUSALS[saved]);
  updateTag(cacheTags.settings);
  return { ok: true, data: saved };
}

export async function saveWeekAction(
  shifts: Shift[],
): Promise<SaveResult<never, Shift[]>> {
  const refused = await barred();
  if (refused) return refused;

  const parsed = weekSchema.safeParse(shifts);
  if (!parsed.success) return fail(explain(parsed.error.issues[0]));

  const result = await write(() => saveWeek(parsed.data));
  if (result !== "ok") return fail(REFUSALS[result]);
  updateTag(cacheTags.settings);
  // Na ordem em que a leitura devolve.
  const data = parsed.data.toSorted(
    (a, b) => a.weekday - b.weekday || a.opensAt.localeCompare(b.opensAt),
  );
  return { ok: true, data };
}

export async function setModeAction(
  mode: OperationMode,
): Promise<SaveResult<never, OperationMode>> {
  const refused = await barred();
  if (refused) return refused;

  const parsed = modeSchema.safeParse(mode);
  if (!parsed.success) return fail(explain(parsed.error.issues[0]));

  // Card 9: "não abre com cadastro faltando" entra aqui, e só aqui.
  const result = await write(() => saveMode(parsed.data));
  if (result !== "ok") return fail(REFUSALS[result]);
  updateTag(cacheTags.settings);
  return { ok: true, data: parsed.data };
}
