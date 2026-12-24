import { z } from "zod";
import {
  normalizeCep,
  normalizeNeighborhood,
} from "@/lib/calculations/delivery";
import type { TablesInsert, TablesUpdate } from "@/types/database";
import type { CepRange } from "@/types/restaurant";
import type { CepRangeForm, DeliveryForm, ZoneForm } from "@/types/settings";
import { INVISIBLE, oneLine, toCount } from "./settings";

/** As colunas de `restaurant_settings` que a tela de Entrega e retirada grava. */
export type DeliveryValues = Pick<
  TablesUpdate<"restaurant_settings">,
  | "accepts_pickup"
  | "city_cep_ranges"
  | "default_fee_cents"
  | "default_min_order_cents"
>;

const MAX_RANGES = 50;
const MAX_CENTS = 1_000_000;
const NOT_MONEY = "Escreva um valor, como 5,00.";
const NOT_CEP = "Digite o CEP com 8 números.";

/** O NaN é o texto que o campo de dinheiro não entendeu. */
const money = z
  .number(NOT_MONEY)
  .int(NOT_MONEY)
  .min(0, NOT_MONEY)
  .max(MAX_CENTS, "Use até R$ 10.000,00.");

/** Linha vazia sai; sem o "até", a faixa é um CEP só. */
const cepRanges = z
  .array(z.object({ from: z.string(), to: z.string() }))
  .transform((rows: CepRangeForm[], context) => {
    const ranges: CepRange[] = [];
    rows.forEach((row, index) => {
      if (!row.from.trim() && !row.to.trim()) return;
      const refuse = (column: keyof CepRange, message: string) =>
        context.addIssue({ code: "custom", path: [index, column], message });

      const from = normalizeCep(row.from);
      const to = row.to.trim() ? normalizeCep(row.to) : from;
      if (!from) refuse("from", NOT_CEP);
      else if (!to) refuse("to", NOT_CEP);
      else if (from > to) refuse("to", "O CEP final vem antes do inicial.");
      else ranges.push({ from, to });
    });
    if (ranges.length > MAX_RANGES) {
      context.addIssue({
        code: "custom",
        message: `Use até ${MAX_RANGES} faixas.`,
      });
    }
    return ranges;
  });

/** Entra o que foi digitado, sai o que vai para o banco. */
export const deliverySchema: z.ZodType<DeliveryValues, DeliveryForm> = z
  .object({
    acceptsPickup: z.boolean(),
    cityCepRanges: cepRanges,
    defaultFeeCents: money,
    defaultMinOrderCents: money,
  })
  .transform((form) => ({
    accepts_pickup: form.acceptsPickup,
    city_cep_ranges: form.cityCepRanges,
    default_fee_cents: form.defaultFeeCents,
    default_min_order_cents: form.defaultMinOrderCents,
  }));

/** As colunas de `delivery_zones` que o editor grava. */
export type ZoneValues = Pick<
  TablesInsert<"delivery_zones">,
  | "name"
  | "neighborhoods"
  | "cep_ranges"
  | "fee_cents"
  | "min_order_cents"
  | "eta_minutes"
  | "is_active"
>;

const MAX_ZONE_NAME = 40;
const MAX_NEIGHBORHOODS = 100;
const MAX_NEIGHBORHOOD_NAME = 60;
const MAX_ETA_MINUTES = 240;

/** Repetido é o que a entrega lê igual: fica o primeiro. */
const neighborhoodList = z.string().transform((typed, context) => {
  const refuse = (message: string) =>
    context.addIssue({ code: "custom", message });
  const found = new Map<string, string>();
  for (const line of typed.split(/[\n,;]/)) {
    const name = oneLine.parse(line);
    if (!name) continue;
    const key = normalizeNeighborhood(name);
    if (name.length > MAX_NEIGHBORHOOD_NAME) {
      refuse(`Cada bairro pode ter até ${MAX_NEIGHBORHOOD_NAME} letras.`);
    } else if (!key) {
      refuse("Cada bairro precisa ter letras ou números.");
    } else if (!found.has(key)) found.set(key, name);
  }
  if (found.size > MAX_NEIGHBORHOODS) {
    refuse(`Use até ${MAX_NEIGHBORHOODS} bairros.`);
  }
  return [...found.values()];
});

export const zoneSchema: z.ZodType<ZoneValues, ZoneForm> = z
  .object({
    name: oneLine.pipe(
      z
        .string()
        .max(MAX_ZONE_NAME, `Use até ${MAX_ZONE_NAME} letras.`)
        .refine(
          (name) => name.replace(INVISIBLE, "").trim() !== "",
          "Dê um nome à região.",
        ),
    ),
    neighborhoods: neighborhoodList,
    cepRanges,
    feeCents: money.nullable(),
    minOrderCents: money.nullable(),
    etaMinutes: z.string().transform((typed, context) => {
      if (typed.trim() === "") return null;
      const minutes = toCount(typed, MAX_ETA_MINUTES);
      if (minutes === null) {
        context.addIssue({
          code: "custom",
          message: `Diga o tempo em minutos, de 1 a ${MAX_ETA_MINUTES}.`,
        });
      }
      return minutes;
    }),
    isActive: z.boolean(),
  })
  .transform((form, context) => {
    if (form.neighborhoods.length === 0 && form.cepRanges.length === 0) {
      context.addIssue({
        code: "custom",
        path: ["neighborhoods"],
        message: "Informe ao menos um bairro ou uma faixa de CEP.",
      });
    }
    return {
      name: form.name,
      neighborhoods: form.neighborhoods,
      cep_ranges: form.cepRanges,
      fee_cents: form.feeCents,
      min_order_cents: form.minOrderCents,
      eta_minutes: form.etaMinutes,
      is_active: form.isActive,
    };
  });
