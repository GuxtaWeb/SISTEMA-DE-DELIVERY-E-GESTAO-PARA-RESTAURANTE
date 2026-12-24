import "server-only";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import type { SettingsValues } from "@/lib/validations/settings";
import type { Tables } from "@/types/database";
import type { OperationMode, Shift, Weekday } from "@/types/restaurant";
import type { SettingsForm } from "@/types/settings";

/**
 * O que a tela de Configurações lê e grava, com a sessão do administrador e sem
 * cache: quem decide é a RLS.
 */

/** "invalid" é o banco recusando o valor; "failed", qualquer outra falha. */
export type WriteResult =
  | "ok"
  | "not_admin"
  | "overlap"
  | "invalid"
  | "failed";

type Answer = { error: { code?: string } | null; status: number };

const FAILED_READ = "Não deu para ler as configurações.";
const FAILED_SAVE = "Não deu para gravar as configurações.";

/** Só código e status: a mensagem do banco pode trazer o que foi digitado. */
function report(message: string, { error, status }: Answer) {
  console.error(message, { code: error?.code, status });
}

async function connect() {
  const env = getSupabaseEnv();
  if (!env) throw new Error("A loja está sem banco.");
  return (await createClient(env)).supabase;
}

function refusal(answer: Answer): Exclude<WriteResult, "ok"> {
  report(FAILED_SAVE, answer);
  const code = answer.error?.code ?? "";
  // 401 é sessão que o banco não aceita mais.
  if (code === "42501" || answer.status === 401) return "not_admin";
  // 23505 é turno repetido no mesmo dia e hora.
  if (code === "23P01" || code === "23505") return "overlap";
  return /^(22|23)/.test(code) ? "invalid" : "failed";
}

const FORM_COLUMNS =
  "name, description, phone, whatsapp, address, pickup_minutes, scheduling_enabled, scheduling_max_days";

function toForm(
  row: Pick<
    Tables<"restaurant_settings">,
    | "name"
    | "description"
    | "phone"
    | "whatsapp"
    | "address"
    | "pickup_minutes"
    | "scheduling_enabled"
    | "scheduling_max_days"
  >,
): SettingsForm {
  return {
    name: row.name ?? "",
    description: row.description ?? "",
    phone: row.phone ?? "",
    whatsapp: row.whatsapp ?? "",
    address: row.address ?? "",
    pickupMinutes: row.pickup_minutes?.toString() ?? "",
    acceptsSchedule: row.scheduling_enabled,
    scheduleDays: String(row.scheduling_max_days),
  };
}

export async function readSettingsForm(): Promise<SettingsForm> {
  const supabase = await connect();
  const answer = await supabase
    .from("restaurant_settings")
    .select(FORM_COLUMNS)
    .single();
  if (answer.error) {
    report(FAILED_READ, answer);
    throw new Error(FAILED_READ);
  }

  return toForm(answer.data);
}

export async function readWeek(): Promise<Shift[]> {
  const supabase = await connect();
  const answer = await supabase
    .from("business_hours")
    .select("weekday, opens_at, closes_at")
    .order("weekday")
    .order("opens_at");
  if (answer.error) {
    report(FAILED_READ, answer);
    throw new Error(FAILED_READ);
  }

  return answer.data.map((row) => ({
    weekday: row.weekday as Weekday,
    opensAt: row.opens_at.slice(0, 5),
    closesAt: row.closes_at.slice(0, 5),
  }));
}

// A linha é única. Nenhuma linha alcançada é a RLS escondendo: não é sucesso.

/** Devolve o formulário como ficou gravado. */
export async function saveSettings(
  values: SettingsValues,
): Promise<SettingsForm | Exclude<WriteResult, "ok">> {
  const supabase = await connect();
  const answer = await supabase
    .from("restaurant_settings")
    .update(values)
    .eq("id", true)
    .select(FORM_COLUMNS);
  if (answer.error) return refusal(answer);
  const [row] = answer.data;
  return row ? toForm(row) : "not_admin";
}

export async function saveMode(mode: OperationMode): Promise<WriteResult> {
  const supabase = await connect();
  const answer = await supabase
    .from("restaurant_settings")
    .update({ operation_mode: mode })
    .eq("id", true)
    .select("id");
  if (answer.error) return refusal(answer);
  return answer.data.length > 0 ? "ok" : "not_admin";
}

export async function saveWeek(shifts: Shift[]): Promise<WriteResult> {
  const supabase = await connect();
  const answer = await supabase.rpc("save_business_hours", {
    shifts: shifts.map(({ weekday, opensAt, closesAt }) => ({
      weekday,
      opens_at: opensAt,
      closes_at: closesAt,
    })),
  });
  return answer.error ? refusal(answer) : "ok";
}
