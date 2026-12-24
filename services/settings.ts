import "server-only";
import { cepRangeForm } from "@/lib/panel/zones";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { toDeliveryArea } from "./db/restaurant-rows";
import { photoUrl } from "./db/shared-rows";
import { confirmPhoto, removeOldPhoto } from "./photos";
import { createClient } from "@/lib/supabase/server";
import type { DeliveryValues } from "@/lib/validations/delivery";
import type { PaymentValues } from "@/lib/validations/payment";
import type { SettingsValues } from "@/lib/validations/settings";
import type { Tables } from "@/types/database";
import type { OperationMode, Shift, Weekday } from "@/types/restaurant";
import type {
  DeliveryForm,
  PaymentForm,
  SettingsForm,
} from "@/types/settings";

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

type Client = Awaited<ReturnType<typeof createClient>>["supabase"];

/** Para as leituras da tela. Quem grava recebe o cliente de `savePanel`. */
async function connect() {
  const env = getSupabaseEnv();
  if (!env) throw new Error("A loja está sem banco.");
  return { url: env.url, supabase: (await createClient(env)).supabase };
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
  "name, description, phone, whatsapp, address, pickup_minutes, scheduling_enabled, scheduling_max_days, logo_path, logo_width, logo_height";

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
    | "logo_path"
    | "logo_width"
    | "logo_height"
  >,
  url: string,
): SettingsForm {
  const { logo_path: path, logo_width: width, logo_height: height } = row;
  return {
    name: row.name ?? "",
    description: row.description ?? "",
    phone: row.phone ?? "",
    whatsapp: row.whatsapp ?? "",
    address: row.address ?? "",
    pickupMinutes: row.pickup_minutes?.toString() ?? "",
    acceptsSchedule: row.scheduling_enabled,
    scheduleDays: String(row.scheduling_max_days),
    // O banco só aceita as três juntas.
    logo:
      path && width && height
        ? { path, width, height, src: photoUrl(url, path) }
        : null,
  };
}

export async function readSettingsForm(): Promise<SettingsForm> {
  const { url, supabase } = await connect();
  const answer = await supabase
    .from("restaurant_settings")
    .select(FORM_COLUMNS)
    .single();
  if (answer.error) {
    report(FAILED_READ, answer);
    throw new Error(FAILED_READ);
  }

  return toForm(answer.data, url);
}

export async function readWeek(): Promise<Shift[]> {
  const { supabase } = await connect();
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

/**
 * Devolve o formulário como ficou gravado. `photoError` é o logotipo recusado:
 * nada é gravado.
 */
export async function saveSettings(
  supabase: Client,
  url: string,
  { logo, ...columns }: SettingsValues,
): Promise<
  SettingsForm | { photoError: string } | Exclude<WriteResult, "ok">
> {
  const current = await supabase
    .from("restaurant_settings")
    .select("logo_path")
    .eq("id", true)
    .maybeSingle();
  if (current.error) return refusal(current);
  if (!current.data) return "not_admin";
  const oldPath = current.data.logo_path;

  const photoError = await confirmPhoto(supabase, "marca", logo, oldPath);
  if (photoError) return { photoError };

  const answer = await supabase
    .from("restaurant_settings")
    .update({
      ...columns,
      logo_path: logo?.path ?? null,
      logo_width: logo?.width ?? null,
      logo_height: logo?.height ?? null,
    })
    .eq("id", true)
    .select(FORM_COLUMNS);
  if (answer.error) return refusal(answer);
  const [row] = answer.data;
  if (!row) return "not_admin";

  // Só depois de gravar. Ela não apaga a que alguma linha ainda cita.
  await removeOldPhoto(supabase, oldPath, row.logo_path);
  return toForm(row, url);
}

export async function saveMode(
  supabase: Client,
  mode: OperationMode,
): Promise<WriteResult> {
  const answer = await supabase
    .from("restaurant_settings")
    .update({ operation_mode: mode })
    .eq("id", true)
    .select("id");
  if (answer.error) return refusal(answer);
  return answer.data.length > 0 ? "ok" : "not_admin";
}

export async function saveWeek(
  supabase: Client,
  shifts: Shift[],
): Promise<WriteResult> {
  const answer = await supabase.rpc("save_business_hours", {
    shifts: shifts.map(({ weekday, opensAt, closesAt }) => ({
      weekday,
      opens_at: opensAt,
      closes_at: closesAt,
    })),
  });
  return answer.error ? refusal(answer) : "ok";
}

const PAYMENT_COLUMNS = "payments, pix_key_type, pix_key, pix_name, pix_city";

function toPaymentForm(
  row: Pick<
    Tables<"restaurant_settings">,
    "payments" | "pix_key_type" | "pix_key" | "pix_name" | "pix_city"
  >,
): PaymentForm {
  return {
    pix: row.payments.includes("pix"),
    cash: row.payments.includes("cash"),
    card: row.payments.includes("card"),
    pixKeyType: row.pix_key_type ?? "",
    pixKey: row.pix_key ?? "",
    pixName: row.pix_name ?? "",
    pixCity: row.pix_city ?? "",
  };
}

export async function readPaymentForm(): Promise<PaymentForm> {
  const { supabase } = await connect();
  const answer = await supabase
    .from("restaurant_settings")
    .select(PAYMENT_COLUMNS)
    .single();
  if (answer.error) {
    report(FAILED_READ, answer);
    throw new Error(FAILED_READ);
  }

  return toPaymentForm(answer.data);
}

export async function savePayment(
  supabase: Client,
  values: PaymentValues,
): Promise<PaymentForm | Exclude<WriteResult, "ok">> {
  const answer = await supabase
    .from("restaurant_settings")
    .update(values)
    .eq("id", true)
    .select(PAYMENT_COLUMNS);
  if (answer.error) return refusal(answer);
  const [row] = answer.data;
  return row ? toPaymentForm(row) : "not_admin";
}

const DELIVERY_COLUMNS =
  "id, accepts_pickup, city_cep_ranges, default_fee_cents, default_min_order_cents";

function toDeliveryForm(
  row: Pick<
    Tables<"restaurant_settings">,
    | "id"
    | "accepts_pickup"
    | "city_cep_ranges"
    | "default_fee_cents"
    | "default_min_order_cents"
  >,
): DeliveryForm {
  const area = toDeliveryArea(row, []);
  return {
    acceptsPickup: row.accepts_pickup,
    cityCepRanges: area.cityCepRanges.map(cepRangeForm),
    defaultFeeCents: area.defaultFeeCents,
    defaultMinOrderCents: area.defaultMinOrderCents,
  };
}

export async function readDeliveryForm(): Promise<DeliveryForm> {
  const { supabase } = await connect();
  const answer = await supabase
    .from("restaurant_settings")
    .select(DELIVERY_COLUMNS)
    .single();
  if (answer.error) {
    report(FAILED_READ, answer);
    throw new Error(FAILED_READ);
  }

  return toDeliveryForm(answer.data);
}

export async function saveDelivery(
  supabase: Client,
  values: DeliveryValues,
): Promise<DeliveryForm | Exclude<WriteResult, "ok">> {
  const answer = await supabase
    .from("restaurant_settings")
    .update(values)
    .eq("id", true)
    .select(DELIVERY_COLUMNS);
  if (answer.error) return refusal(answer);
  const [row] = answer.data;
  return row ? toDeliveryForm(row) : "not_admin";
}
