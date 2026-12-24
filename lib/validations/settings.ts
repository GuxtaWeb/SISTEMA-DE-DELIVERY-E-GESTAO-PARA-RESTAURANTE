import { z } from "zod";
import { findShiftProblems, SHIFT_TIME } from "@/lib/calculations/week";
import { Constants, type TablesUpdate } from "@/types/database";
import type { PhotoRef } from "@/types/panel";
import type { Shift } from "@/types/restaurant";
import type { SettingsForm } from "@/types/settings";
import { PHONE } from "./checkout";
import { PHOTO_MISSING, photoSchema } from "./photo";

/** O campo da tela usa o mesmo limite que o servidor. */
export const settingsLimits = {
  name: 60,
  description: 160,
  address: 200,
} as const;

/**
 * As colunas de `restaurant_settings` que a tela grava, e o logotipo, que o
 * serviço confere antes de abrir nas três dele.
 */
export type SettingsValues = Pick<
  TablesUpdate<"restaurant_settings">,
  | "name"
  | "description"
  | "phone"
  | "whatsapp"
  | "address"
  | "pickup_minutes"
  | "scheduling_enabled"
  | "scheduling_max_days"
> & { logo: PhotoRef | null };

const MAX_PICKUP_MINUTES = 240;
const MAX_SCHEDULE_DAYS = 14;
/** Sete dias com dez turnos já é muito além de qualquer restaurante. */
const MAX_SHIFTS = 70;

const TOLL_FREE = /^0800\d{6,7}$/;

/** Caracteres que não aparecem, inclusive "letras" como o preenchedor coreano. */
export const INVISIBLE = /\p{Default_Ignorable_Code_Point}/gu;

/** Uma linha só, sem espaço sobrando. */
export const oneLine = z
  .string()
  .transform((typed) => typed.replace(/[\s\p{Cc}]+/gu, " ").trim());

const upTo = (max: number) => z.string().max(max, `Use até ${max} letras.`);

/** Só com invisíveis é vazio. */
const optionalText = (max: number) =>
  oneLine
    .pipe(upTo(max))
    .transform((text) => (text.replace(INVISIBLE, "").trim() ? text : null));

const nameSchema = oneLine.pipe(
  upTo(settingsLimits.name)
    .refine(
      (name) => name === "" || /[\p{L}\p{N}]/u.test(name.replace(INVISIBLE, "")),
      "O nome precisa ter letras ou números.",
    )
    .transform((name) => name || null),
);

/** Aceita máscara e +55. Devolve só os dígitos, sem o 55; null é inválido. */
function toPhone(typed: string, shapes: RegExp[]): string | null {
  if (!/^\+?[\d\s().-]*$/.test(typed)) return null;
  let digits = typed.replace(/\D/g, "");
  if (typed.startsWith("+")) {
    if (!digits.startsWith("55")) return null;
    digits = digits.slice(2);
  } else if (digits.length >= 12 && digits.startsWith("55")) {
    // Com 10 ou 11 dígitos, 55 é o DDD.
    digits = digits.slice(2);
  }
  return shapes.some((shape) => shape.test(digits)) ? digits : null;
}

const phoneSchema = (message: string, shapes: RegExp[]) =>
  z
    .string()
    .trim()
    .transform((typed, context) => {
      if (typed === "") return null;
      const digits = toPhone(typed, shapes);
      if (digits === null) context.addIssue({ code: "custom", message });
      return digits;
    });

/** Inteiro de 1 até `max`; null é fora disso. */
export function toCount(typed: string, max: number): number | null {
  const text = typed.trim();
  const value = Number(text);
  return /^\d+$/.test(text) && value >= 1 && value <= max ? value : null;
}

/** Entra o que foi digitado, sai o que vai para o banco. */
export const settingsSchema: z.ZodType<SettingsValues, SettingsForm> = z
  .object({
    name: nameSchema,
    description: optionalText(settingsLimits.description),
    phone: phoneSchema("Confira o telefone, com DDD.", [PHONE, TOLL_FREE]),
    whatsapp: phoneSchema("Confira o WhatsApp, com DDD.", [PHONE]),
    address: optionalText(settingsLimits.address),
    pickupMinutes: z.string().transform((typed, context) => {
      if (typed.trim() === "") return null;
      const minutes = toCount(typed, MAX_PICKUP_MINUTES);
      if (minutes === null) {
        context.addIssue({
          code: "custom",
          message: `Diga o preparo em minutos, de 1 a ${MAX_PICKUP_MINUTES}.`,
        });
      }
      return minutes;
    }),
    acceptsSchedule: z.boolean(),
    scheduleDays: z.string(),
    // A tela manda também o endereço da prévia, que o `photoSchema` deixa de fora.
    logo: photoSchema.extend({ src: z.string(PHOTO_MISSING) }).nullable(),
  })
  .transform((form, context) => {
    const { pickupMinutes, acceptsSchedule, scheduleDays, logo, ...columns } =
      form;
    const days = toCount(scheduleDays, MAX_SCHEDULE_DAYS);
    if (acceptsSchedule && days === null) {
      context.addIssue({
        code: "custom",
        path: ["scheduleDays"],
        message: `Diga até quantos dias, de 1 a ${MAX_SCHEDULE_DAYS}.`,
      });
    }
    return {
      ...columns,
      logo: logo && {
        path: logo.path,
        width: logo.width,
        height: logo.height,
      },
      pickup_minutes: pickupMinutes,
      scheduling_enabled: acceptsSchedule,
      // Desligado e sem número que sirva, o que está guardado fica.
      ...(days !== null && { scheduling_max_days: days }),
    };
  });

/** A semana inteira, como vai para `save_business_hours`. */
export const weekSchema: z.ZodType<Shift[], Shift[]> = z
  .array(
    z.strictObject({
      weekday: z.literal([0, 1, 2, 3, 4, 5, 6]),
      opensAt: z.string().regex(SHIFT_TIME, "Confira a hora de abrir."),
      closesAt: z.string().regex(SHIFT_TIME, "Confira a hora de fechar."),
    }),
  )
  .max(MAX_SHIFTS, "Há turnos demais. Apague alguns.")
  .superRefine((shifts, context) => {
    for (const { index, field, message } of findShiftProblems(shifts)) {
      context.addIssue({ code: "custom", path: [index, field], message });
    }
  });

export const modeSchema = z.enum(Constants.public.Enums.operation_mode);
