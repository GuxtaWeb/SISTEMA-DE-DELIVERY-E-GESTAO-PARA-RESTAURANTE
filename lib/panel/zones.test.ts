import { expect, test } from "vitest";
import { zoneSchema } from "@/lib/validations/delivery";
import { zoneFormOf } from "./zones";

test("o editor abre a região como se digita, e gravar de volta não muda nada", () => {
  const zone = {
    id: "1",
    name: "Norte",
    neighborhoods: ["Centro", "Vila Nova"],
    cepRanges: [
      { from: "13480000", to: "13480000" },
      { from: "13481000", to: "13481999" },
    ],
    feeCents: null,
    minOrderCents: 0,
    etaMinutes: null,
    isActive: false,
  };
  const form = zoneFormOf(zone);

  expect(form).toMatchObject({
    neighborhoods: "Centro\nVila Nova",
    cepRanges: [
      { from: "13480-000", to: "" },
      { from: "13481-000", to: "13481-999" },
    ],
    etaMinutes: "",
  });
  expect(zoneSchema.parse(form)).toMatchObject({
    neighborhoods: zone.neighborhoods,
    cep_ranges: zone.cepRanges,
    fee_cents: null,
    eta_minutes: null,
    is_active: false,
  });
});
