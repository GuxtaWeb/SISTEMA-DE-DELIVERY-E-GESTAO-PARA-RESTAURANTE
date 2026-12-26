import { describe, expect, test } from "vitest";
import type { DeliveryArea, DeliveryZone } from "@/types/restaurant";
import {
  hasDelivery,
  normalizeCep,
  normalizeNeighborhood,
  quoteDelivery,
} from "./delivery";

const zone = (changes: Partial<DeliveryZone>): DeliveryZone => ({
  id: "zona",
  name: "Zona",
  neighborhoods: [],
  cepRanges: [],
  feeCents: 700,
  minOrderCents: 2500,
  etaMinutes: 40,
  isActive: true,
  ...changes,
});

const area = (
  zones: DeliveryZone[],
  changes: Partial<DeliveryArea> = {},
): DeliveryArea => ({
  cityCepRanges: [{ from: "13480000", to: "13489999" }],
  zones,
  defaultFeeCents: 900,
  defaultMinOrderCents: 3000,
  ...changes,
});

const zoneIdFor = (
  deliveryArea: DeliveryArea,
  cep: string,
  neighborhood = "",
) => {
  const quote = quoteDelivery(deliveryArea, { cep, neighborhood });
  return quote.status === "served" ? quote.zoneId : quote.status;
};

describe("CEP digitado", () => {
  test.each([
    ["13480-000", "13480000"],
    [" 13480 000 ", "13480000"],
    ["13480000", "13480000"],
  ])("aceita %j", (typed, digits) => {
    expect(normalizeCep(typed)).toBe(digits);
  });

  test.each(["", "1348-000", "134800001", "sem cep"])("recusa %j", (typed) => {
    expect(normalizeCep(typed)).toBeNull();
  });
});

describe("nome de bairro", () => {
  test.each([
    ["  JARDIM   São  Paulo ", "jardim sao paulo"],
    ["Jd. São Paulo", "jardim sao paulo"],
    ["Vl Nova", "vila nova"],
    ["Pq. Industrial", "parque industrial"],
    ["Sta. Cruz", "santa cruz"],
    ["Sto. Antônio", "santo antonio"],
    ["Res. das Flores", "residencial das flores"],
  ])("%j vira %j", (typed, normalized) => {
    expect(normalizeNeighborhood(typed)).toBe(normalized);
  });

  test("só expande abreviação no começo do nome", () => {
    expect(normalizeNeighborhood("Alto da Vl")).toBe("alto da vl");
  });
});

describe("região de entrega", () => {
  test("responde com taxa, mínimo e prazo da região", () => {
    const deliveryArea = area([
      zone({ id: "centro", name: "Centro", neighborhoods: ["Centro"] }),
    ]);
    expect(
      quoteDelivery(deliveryArea, { cep: "13480-100", neighborhood: "centro" }),
    ).toEqual({
      status: "served",
      zoneId: "centro",
      zoneName: "Centro",
      feeCents: 700,
      minOrderCents: 2500,
      etaMinutes: 40,
    });
  });

  test("pede correção quando o CEP não tem 8 dígitos", () => {
    const deliveryArea = area([zone({ neighborhoods: ["Centro"] })]);
    expect(zoneIdFor(deliveryArea, "1348", "Centro")).toBe("invalid_cep");
  });

  test("recusa bairro de mesmo nome em outra cidade", () => {
    const deliveryArea = area([zone({ neighborhoods: ["Centro"] })]);
    expect(zoneIdFor(deliveryArea, "01001-000", "Centro")).toBe("outside_city");
  });

  test("recusa bairro da cidade que nenhuma região cobre", () => {
    const deliveryArea = area([zone({ neighborhoods: ["Centro"] })]);
    expect(zoneIdFor(deliveryArea, "13480-100", "Distrito")).toBe("not_served");
  });

  test("CEP vence quando bairro e CEP apontam regiões diferentes", () => {
    const deliveryArea = area([
      zone({ id: "por-bairro", neighborhoods: ["Centro"] }),
      zone({
        id: "por-cep",
        cepRanges: [{ from: "13481000", to: "13481999" }],
      }),
    ]);
    expect(zoneIdFor(deliveryArea, "13481-500", "Centro")).toBe("por-cep");
  });

  test("entre duas faixas de CEP, vale a mais estreita", () => {
    const deliveryArea = area([
      zone({ id: "larga", cepRanges: [{ from: "13480000", to: "13489999" }] }),
      zone({
        id: "estreita",
        cepRanges: [{ from: "13481000", to: "13481999" }],
      }),
    ]);
    expect(zoneIdFor(deliveryArea, "13481-500")).toBe("estreita");
    expect(zoneIdFor(deliveryArea, "13482-000")).toBe("larga");
  });

  test("inclui o primeiro e o último CEP da faixa", () => {
    const deliveryArea = area([
      zone({ cepRanges: [{ from: "13481000", to: "13481999" }] }),
    ]);
    expect(zoneIdFor(deliveryArea, "13481-000")).toBe("zona");
    expect(zoneIdFor(deliveryArea, "13481-999")).toBe("zona");
    expect(zoneIdFor(deliveryArea, "13482-000")).toBe("not_served");
  });

  test("atende uma cidade vizinha quando a região traz a faixa de CEP dela", () => {
    const deliveryArea = area([
      zone({
        id: "vizinha",
        cepRanges: [{ from: "13490000", to: "13490999" }],
      }),
    ]);
    expect(zoneIdFor(deliveryArea, "13490-100")).toBe("vizinha");
  });

  test("ignora região desligada", () => {
    const deliveryArea = area([
      zone({ isActive: false, neighborhoods: ["Centro"] }),
      zone({
        isActive: false,
        cepRanges: [{ from: "13480000", to: "13489999" }],
      }),
    ]);
    expect(zoneIdFor(deliveryArea, "13480-100", "Centro")).toBe("not_served");
  });

  test("bairro vazio não casa com nada", () => {
    const deliveryArea = area([zone({ neighborhoods: [""] })]);
    expect(zoneIdFor(deliveryArea, "13480-100", "  ")).toBe("not_served");
  });
});

describe("valores da região", () => {
  const quoteFor = (changes: Partial<DeliveryZone>) =>
    quoteDelivery(area([zone({ neighborhoods: ["Centro"], ...changes })]), {
      cep: "13480-100",
      neighborhood: "Centro",
    });

  test("usa os padrões do restaurante quando a região não define os seus", () => {
    expect(quoteFor({ feeCents: null, minOrderCents: null })).toMatchObject({
      feeCents: 900,
      minOrderCents: 3000,
    });
  });

  test("respeita entrega grátis e região sem mínimo", () => {
    expect(quoteFor({ feeCents: 0, minOrderCents: 0 })).toMatchObject({
      feeCents: 0,
      minOrderCents: 0,
    });
  });
});

describe("se a loja entrega", () => {
  const range = [{ from: "13480000", to: "13480999" }];

  test.each<[string, DeliveryArea, boolean]>([
    ["sem região", area([]), false],
    ["região com CEP", area([zone({ cepRanges: range })]), true],
    ["região desligada", area([zone({ cepRanges: range, isActive: false })]), false],
    ["bairro dentro da cidade", area([zone({ neighborhoods: ["Centro"] })]), true],
    [
      "bairro sem os CEPs da cidade",
      area([zone({ neighborhoods: ["Centro"] })], { cityCepRanges: [] }),
      false,
    ],
    ["região vazia", area([zone({})]), false],
  ])("%s", (_, deliveryArea, expected) => {
    expect(hasDelivery(deliveryArea)).toBe(expected);
  });
});
