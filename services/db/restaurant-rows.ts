import { z } from "zod";
import { brand } from "@/config/brand";
import { formatPhone } from "@/lib/utils/phone";
import type { Json, Tables } from "@/types/database";
import type {
  CepRange,
  DeliveryArea,
  Restaurant,
  Shift,
  Weekday,
} from "@/types/restaurant";
import { formatError, parseList, sortRows, toPicture } from "./shared-rows";

/* Das linhas do banco para o que a loja sabe do restaurante. */

/** O visitante não lê o Pix. */
export type SettingsRow = Omit<
  Tables<"restaurant_settings">,
  "pix_key" | "pix_name" | "pix_city" | "pix_key_type"
>;

const WEEKDAYS: readonly Weekday[] = [0, 1, 2, 3, 4, 5, 6];

/** Como o Postgres devolve um `time` sem segundos. */
const TIME = /^([01]\d|2[0-3]):[0-5]\d:00$/;

const cep = z.string().regex(/^\d{8}$/);
const cepRangeSchema = z
  .strictObject({ from: cep, to: cep })
  .refine(({ from, to }) => from <= to);

export function toRestaurant({
  settings,
  hours,
  zones,
  supabaseUrl = "",
}: {
  /** De onde sai o endereço do logotipo. */
  supabaseUrl?: string;
  settings: SettingsRow;
  hours: Tables<"business_hours">[];
  zones: Tables<"delivery_zones">[];
}): Restaurant {
  return {
    name: settings.name?.trim() || brand.name,
    description: settings.description?.trim() || brand.description,
    logo: toPicture(
      "restaurant_settings",
      {
        image_path: settings.logo_path,
        image_width: settings.logo_width,
        image_height: settings.logo_height,
      },
      String(settings.id),
      supabaseUrl,
    ),
    isDemo: settings.is_demo,
    operation: {
      mode: settings.operation_mode,
      timeZone: settings.time_zone,
      scheduleDays: settings.scheduling_enabled
        ? settings.scheduling_max_days
        : null,
      shifts: hours
        .map(toShift)
        // "09:30" e "18:00" já se ordenam como texto.
        .toSorted(
          (a, b) =>
            a.weekday - b.weekday || a.opensAt.localeCompare(b.opensAt),
        ),
    },
    delivery: toDeliveryArea(settings, zones),
    acceptsPickup: settings.accepts_pickup,
    pickupMinutes: settings.pickup_minutes,
    payments: settings.payments,
    phone: settings.phone && formatPhone(settings.phone),
    whatsapp: settings.whatsapp,
    address: settings.address,
  };
}

/** As regiões, inativas também, na ordem em que valem. */
export function toDeliveryArea(
  settings: Pick<
    SettingsRow,
    "id" | "city_cep_ranges" | "default_fee_cents" | "default_min_order_cents"
  >,
  zones: Tables<"delivery_zones">[],
): DeliveryArea {
  return {
    cityCepRanges: toCepRanges(
      settings.city_cep_ranges,
      "restaurant_settings.city_cep_ranges",
      String(settings.id),
    ),
    zones: sortRows(zones).map((row) => ({
      id: row.id,
      name: row.name,
      neighborhoods: row.neighborhoods,
      cepRanges: toCepRanges(
        row.cep_ranges,
        "delivery_zones.cep_ranges",
        row.id,
      ),
      feeCents: row.fee_cents,
      minOrderCents: row.min_order_cents,
      etaMinutes: row.eta_minutes,
      isActive: row.is_active,
    })),
    defaultFeeCents: settings.default_fee_cents,
    defaultMinOrderCents: settings.default_min_order_cents,
  };
}

function toShift(row: Tables<"business_hours">): Shift {
  const weekday = WEEKDAYS.find((day) => day === row.weekday);
  if (weekday === undefined) {
    throw formatError("business_hours.weekday", row.id, "dia fora de 0 a 6");
  }

  const toTime = (column: "opens_at" | "closes_at") => {
    if (!TIME.test(row[column])) {
      const field = `business_hours.${column}`;
      throw formatError(field, row.id, "hora fora do formato 18:00:00");
    }
    return row[column].slice(0, 5);
  };

  return { weekday, opensAt: toTime("opens_at"), closesAt: toTime("closes_at") };
}

function toCepRanges(list: Json, field: string, row: string): CepRange[] {
  return parseList(cepRangeSchema, list, field, row);
}
