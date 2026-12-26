import { describe, expect, test } from "vitest";
import type { DeliveryArea, DeliveryZone } from "@/types/restaurant";
import { listZones, summarizeDelivery } from "./delivery-text";

const zone = (name: string, changes: Partial<DeliveryZone> = {}) => ({
  id: name,
  name,
  neighborhoods: [],
  cepRanges: [{ from: "01000000", to: "01999999" }],
  feeCents: null,
  minOrderCents: null,
  etaMinutes: null,
  isActive: true,
  ...changes,
});

const area = (...zones: DeliveryZone[]): DeliveryArea => ({
  cityCepRanges: [],
  zones,
  defaultFeeCents: 800,
  defaultMinOrderCents: 2500,
});

describe("listZones", () => {
  test("completa com os valores padrão e esconde a região desligada", () => {
    const zones = listZones(
      area(
        zone("Centro", { feeCents: 500, etaMinutes: 35 }),
        zone("Jardins"),
        zone("Longe", { isActive: false }),
      ),
    );
    expect(zones).toEqual([
      {
        id: "Centro",
        name: "Centro",
        neighborhoods: [],
        feeCents: 500,
        minOrderCents: 2500,
        etaMinutes: 35,
      },
      {
        id: "Jardins",
        name: "Jardins",
        neighborhoods: [],
        feeCents: 800,
        minOrderCents: 2500,
        etaMinutes: null,
      },
    ]);
  });
});

test("só com bairros e sem os CEPs da cidade, não promete entrega", () => {
  const unserved = area(
    zone("Centro", { cepRanges: [], neighborhoods: ["Centro"] }),
  );
  const range = { from: "01000000", to: "05999999" };

  expect(listZones(unserved)).toEqual([]);
  expect(summarizeDelivery(unserved)).toBeNull();
  expect(listZones({ ...unserved, cityCepRanges: [range] })).toHaveLength(1);
});

test("a região só com bairros não aparece ao lado de uma que atende", () => {
  const mixed = area(
    zone("Centro", { feeCents: 900 }),
    zone("Jardins", {
      cepRanges: [],
      neighborhoods: ["Jardins"],
      feeCents: 300,
    }),
  );
  const range = { from: "01000000", to: "05999999" };

  expect(listZones(mixed).map(({ name }) => name)).toEqual(["Centro"]);
  // A menor taxa também é a de quem atende.
  expect(summarizeDelivery(mixed)?.lowestFeeCents).toBe(900);
  expect(listZones({ ...mixed, cityCepRanges: [range] })).toHaveLength(2);
});

describe("summarizeDelivery", () => {
  test("do menor ao maior prazo e a menor taxa", () => {
    const summary = summarizeDelivery(
      area(
        zone("a", { feeCents: 500, etaMinutes: 35 }),
        zone("b", { feeCents: 1200, etaMinutes: 60 }),
        zone("c"),
      ),
    );
    expect(summary).toEqual({ time: "35 a 60 min", lowestFeeCents: 500 });
  });

  test("um prazo só", () => {
    expect(summarizeDelivery(area(zone("a", { etaMinutes: 40 })))?.time).toBe(
      "40 min",
    );
  });

  test("sem prazo informado, não inventa", () => {
    expect(summarizeDelivery(area(zone("a")))?.time).toBeNull();
  });

  test("sem região ativa, não há entrega", () => {
    expect(summarizeDelivery(area())).toBeNull();
  });
});
