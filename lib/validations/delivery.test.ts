import { expect, test } from "vitest";
import type { DeliveryForm, ZoneForm } from "@/types/settings";
import { deliverySchema, zoneSchema } from "./delivery";

const form: DeliveryForm = {
  acceptsPickup: false,
  cityCepRanges: [
    { from: "13480-000", to: "13489-999" },
    { from: "", to: " " },
    { from: "13490000", to: "" },
  ],
  defaultFeeCents: 0,
  defaultMinOrderCents: 2500,
};

const refusal = (changes: object) => {
  const result = deliverySchema.safeParse({ ...form, ...changes });
  if (result.success) return null;
  const [{ path, message }] = result.error.issues;
  return [path, message];
};

test("normaliza as faixas, ignora linha vazia e repete o CEP só", () => {
  expect(deliverySchema.parse(form)).toEqual({
    accepts_pickup: false,
    city_cep_ranges: [
      { from: "13480000", to: "13489999" },
      { from: "13490000", to: "13490000" },
    ],
    default_fee_cents: 0,
    default_min_order_cents: 2500,
  });
  expect(deliverySchema.parse({ ...form, cityCepRanges: [] }).city_cep_ranges).toEqual([]);
});

test.each([
  [{ from: "13480", to: "" }, "from", "Digite o CEP com 8 números."],
  [{ from: "", to: "13480000" }, "from", "Digite o CEP com 8 números."],
  [{ from: "13480000", to: "1348" }, "to", "Digite o CEP com 8 números."],
  [{ from: "13480001", to: "13480000" }, "to", "O CEP final vem antes do inicial."],
])("aponta a linha da faixa %o", (row, column, message) => {
  const cityCepRanges = [form.cityCepRanges[0], row];
  expect(refusal({ cityCepRanges })).toEqual([["cityCepRanges", 1, column], message]);
});

test("até 50 faixas", () => {
  const rows = (length: number) => Array.from({ length }, () => form.cityCepRanges[0]);
  expect(refusal({ cityCepRanges: rows(50) })).toBeNull();
  expect(refusal({ cityCepRanges: rows(51) })).toEqual([["cityCepRanges"], "Use até 50 faixas."]);
});

test.each([null, NaN, -1, 1.5])("valor %s não é dinheiro", (value) => {
  for (const field of ["defaultFeeCents", "defaultMinOrderCents"]) {
    expect(refusal({ [field]: value })).toEqual([[field], "Escreva um valor, como 5,00."]);
  }
});

test("o teto é R$ 10.000,00", () => {
  expect(refusal({ defaultFeeCents: 1_000_000 })).toBeNull();
  expect(refusal({ defaultFeeCents: 1_000_001 })).toEqual([
    ["defaultFeeCents"],
    "Use até R$ 10.000,00.",
  ]);
});

const zone: ZoneForm = {
  name: "  Zona   Norte ",
  neighborhoods: "Jd. São Paulo\nCentro, JARDIM SAO PAULO;  Vila   Nova \n\n",
  cepRanges: [{ from: "13480-000", to: "" }],
  feeCents: null,
  minOrderCents: 0,
  etaMinutes: " 45 ",
  isActive: true,
};

test("a região vai limpa, com cada bairro uma vez", () => {
  expect(zoneSchema.parse(zone)).toEqual({
    name: "Zona Norte",
    neighborhoods: ["Jd. São Paulo", "Centro", "Vila Nova"],
    cep_ranges: [{ from: "13480000", to: "13480000" }],
    fee_cents: null,
    min_order_cents: 0,
    eta_minutes: 45,
    is_active: true,
  });
  expect(zoneSchema.parse({ ...zone, etaMinutes: "" }).eta_minutes).toBeNull();
});

const many = (length: number) => Array.from({ length }, (_, i) => `Bairro ${i}`).join("\n");

test.each([
  [{ name: " " }, ["name"], "Dê um nome à região."],
  [{ name: "\u3164" }, ["name"], "Dê um nome à região."],
  [{ name: "a".repeat(41) }, ["name"], "Use até 40 letras."],
  [{ neighborhoods: "a".repeat(61) }, ["neighborhoods"], "Cada bairro pode ter até 60 letras."],
  [{ neighborhoods: "Centro\n!!!" }, ["neighborhoods"], "Cada bairro precisa ter letras ou números."],
  [{ neighborhoods: many(101) }, ["neighborhoods"], "Use até 100 bairros."],
  [{ neighborhoods: " , ", cepRanges: [{ from: "", to: "" }] }, ["neighborhoods"], "Informe ao menos um bairro ou uma faixa de CEP."],
  [{ cepRanges: [{ from: "13480001", to: "13480000" }] }, ["cepRanges", 0, "to"], "O CEP final vem antes do inicial."],
  [{ feeCents: NaN }, ["feeCents"], "Escreva um valor, como 5,00."],
  [{ minOrderCents: 1_000_001 }, ["minOrderCents"], "Use até R$ 10.000,00."],
  [{ etaMinutes: "0" }, ["etaMinutes"], "Diga o tempo em minutos, de 1 a 240."],
  [{ etaMinutes: "241" }, ["etaMinutes"], "Diga o tempo em minutos, de 1 a 240."],
])("recusa a região %#", (changes, path, message) => {
  const result = zoneSchema.safeParse({ ...zone, ...changes });
  expect(result.error?.issues[0]).toMatchObject({ path, message });
});

test("100 bairros cabem", () => {
  expect(zoneSchema.safeParse({ ...zone, neighborhoods: many(100) }).success).toBe(true);
});
