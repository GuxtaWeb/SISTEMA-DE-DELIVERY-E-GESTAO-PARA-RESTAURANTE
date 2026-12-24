import { describe, expect, expectTypeOf, test } from "vitest";
import { brand } from "@/config/brand";
import { demoRestaurant } from "@/services/demo/restaurant";
import type { Enums, Tables } from "@/types/database";
import type { OperationMode, PaymentMethod } from "@/types/restaurant";
import { type SettingsRow, toRestaurant } from "./restaurant-rows";

const created = "2026-01-01T00:00:00+00:00";

const settings = (changes: Partial<SettingsRow> = {}): SettingsRow => ({
  id: true,
  is_demo: false,
  name: null,
  description: null,
  logo_path: null,
  logo_width: null,
  logo_height: null,
  phone: null,
  whatsapp: null,
  address: null,
  pickup_minutes: null,
  time_zone: "America/Sao_Paulo",
  operation_mode: "schedule",
  city_cep_ranges: [],
  default_fee_cents: 0,
  default_min_order_cents: 0,
  accepts_pickup: true,
  payments: ["cash"],
  scheduling_enabled: false,
  scheduling_max_days: 2,
  created_at: created,
  ...changes,
});

const hour = (
  changes: Partial<Tables<"business_hours">> = {},
): Tables<"business_hours"> => ({
  id: "h1",
  weekday: 1,
  opens_at: "18:00:00",
  closes_at: "23:00:00",
  created_at: created,
  ...changes,
});

const zone = (
  id: string,
  changes: Partial<Tables<"delivery_zones">> = {},
): Tables<"delivery_zones"> => ({
  id,
  name: `Região ${id}`,
  neighborhoods: [],
  cep_ranges: [],
  fee_cents: null,
  min_order_cents: null,
  eta_minutes: null,
  sort_order: 0,
  is_active: true,
  created_at: created,
  ...changes,
});

const convert = (
  changes: Partial<Parameters<typeof toRestaurant>[0]> = {},
) =>
  toRestaurant({ settings: settings(), hours: [], zones: [], ...changes });

test("as listas fechadas do banco são as do código", () => {
  expectTypeOf<Enums<"operation_mode">>().toEqualTypeOf<OperationMode>();
  expectTypeOf<Enums<"payment_method">>().toEqualTypeOf<PaymentMethod>();
});

test("as linhas da demonstração voltam como o objeto dela", () => {
  const { operation, delivery } = demoRestaurant;

  const built = toRestaurant({
    settings: settings({
      is_demo: true,
      city_cep_ranges: delivery.cityCepRanges,
      default_fee_cents: delivery.defaultFeeCents,
      default_min_order_cents: delivery.defaultMinOrderCents,
      pickup_minutes: demoRestaurant.pickupMinutes,
      payments: demoRestaurant.payments,
    }),
    hours: operation.shifts.map((shift) =>
      hour({
        weekday: shift.weekday,
        opens_at: `${shift.opensAt}:00`,
        closes_at: `${shift.closesAt}:00`,
      }),
    ),
    zones: delivery.zones.map((area, index) =>
      zone(area.id, {
        name: area.name,
        neighborhoods: area.neighborhoods,
        cep_ranges: area.cepRanges,
        fee_cents: area.feeCents,
        min_order_cents: area.minOrderCents,
        eta_minutes: area.etaMinutes,
        sort_order: index,
      }),
    ),
  });

  expect(built).toStrictEqual(demoRestaurant);
});

test("o que o dono não informou continua null e o Pix não passa", () => {
  const built = convert({
    settings: {
      ...settings({ phone: "telefone de exemplo", address: "Rua Exemplo" }),
      ...{ pix_key: "chave de exemplo" },
    },
  });

  expect(built.phone).toBe("telefone de exemplo");
  expect(built.address).toBe("Rua Exemplo");
  expect(built.pickupMinutes).toBeNull();
  expect(JSON.stringify(built)).not.toContain("chave de exemplo");
});

test("turnos por dia e abertura, regiões pela ordenação", () => {
  const hours = [
    hour({ weekday: 2, opens_at: "11:00:00" }),
    hour({ weekday: 1, opens_at: "18:00:00" }),
    hour({ weekday: 1, opens_at: "09:30:00" }),
  ];
  const zones = [zone("b", { sort_order: 2 }), zone("a", { sort_order: 1 })];
  const before = structuredClone({ hours, zones });

  const built = convert({ hours, zones });

  expect(
    built.operation.shifts.map((s) => `${s.weekday} ${s.opensAt}`),
  ).toEqual(["1 09:30", "1 18:00", "2 11:00"]);
  expect(built.delivery.zones.map(({ id }) => id)).toEqual(["a", "b"]);
  expect({ hours, zones }).toStrictEqual(before);
});

describe("hora e dia", () => {
  test.each(["opens_at", "closes_at"])("%s torto é erro", (field) => {
    for (const wrong of [
      "18:00",
      "24:00:00",
      "18:60:00",
      "18:00:30",
      "8:00:00",
      "118:00:00",
      "18:00:00-03",
      "",
    ]) {
      expect(() => convert({ hours: [hour({ [field]: wrong })] })).toThrow(
        `business_hours.${field} (linha h1)`,
      );
    }
  });

  test("meia-noite e o último minuto passam", () => {
    const [shift] = convert({
      hours: [hour({ opens_at: "00:00:00", closes_at: "23:59:00" })],
    }).operation.shifts;

    expect(shift).toStrictEqual({
      weekday: 1,
      opensAt: "00:00",
      closesAt: "23:59",
    });
  });

  test.each([-1, 7, 1.5])("weekday %d é erro", (weekday) => {
    expect(() => convert({ hours: [hour({ weekday })] })).toThrow(
      "business_hours.weekday (linha h1)",
    );
  });
});

describe("faixas de CEP", () => {
  const good = { from: "12345000", to: "12345000" };

  test.each([
    ["sem from", { to: "12345999" }],
    ["sete dígitos", { from: "1234500", to: "12345999" }],
    ["nove dígitos no início", { from: "012345000", to: "12345999" }],
    ["nove dígitos no fim", { from: "12345000", to: "123459990" }],
    ["com traço", { from: "12345-000", to: "12345999" }],
    ["número", { from: 12345000, to: "12345999" }],
    ["invertida", { from: "12345999", to: "12345000" }],
    ["chave a mais", { ...good, bairro: "Centro" }],
    ["item nulo", null],
  ])("%s é erro nas duas listas", (_, wrong) => {
    expect(() =>
      convert({
        settings: settings({ city_cep_ranges: [good, wrong] }),
      }),
    ).toThrow("restaurant_settings.city_cep_ranges (linha true): item 2");
    expect(() =>
      convert({ zones: [zone("z1", { cep_ranges: [good, wrong] })] }),
    ).toThrow("delivery_zones.cep_ranges (linha z1): item 2");
  });

  test("fora de lista é erro", () => {
    expect(() =>
      convert({ zones: [zone("z1", { cep_ranges: good })] }),
    ).toThrow("delivery_zones.cep_ranges (linha z1): precisa ser uma lista");
  });
});

test("sem nome e descrição no banco, vale o reserva", () => {
  const built = convert({ settings: settings({ name: "  " }) });

  expect(built.name).toBe(brand.name);
  expect(built.description).toBe(brand.description);
  expect(built.logo).toBeNull();
});

test("a marca do banco, com o logotipo no armazenamento", () => {
  const built = convert({
    supabaseUrl: "http://banco.local",
    settings: settings({
      name: "Açaí do João",
      description: "Na tigela.",
      logo_path: "marca/x.webp",
      logo_width: 320,
      logo_height: 80,
    }),
  });

  expect(built).toMatchObject({
    name: "Açaí do João",
    description: "Na tigela.",
    logo: {
      src: "http://banco.local/storage/v1/object/public/cardapio/marca/x.webp",
      width: 320,
      height: 80,
    },
  });
});

test("telefone guardado só com dígitos aparece formatado", () => {
  const built = convert({
    settings: settings({ phone: "11912345678", whatsapp: "11912345678" }),
  });

  expect(built.phone).toBe("(11) 91234-5678");
  expect(built.whatsapp).toBe("11912345678");
});

test("os dias para marcar só valem com o agendamento ligado", () => {
  const days = (scheduling_enabled: boolean) =>
    convert({
      settings: settings({ scheduling_enabled, scheduling_max_days: 5 }),
    }).operation.scheduleDays;

  expect(days(true)).toBe(5);
  expect(days(false)).toBeNull();
});
