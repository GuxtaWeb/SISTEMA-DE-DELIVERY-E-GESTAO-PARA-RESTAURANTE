import { expect, test } from "vitest";
import { findZoneOverlaps } from "@/lib/calculations/zone-overlaps";
import { formatBRL } from "@/lib/calculations/money";
import type { DeliveryArea, DeliveryZone } from "@/types/restaurant";
import {
  draftZone,
  overlapTexts,
  quoteText,
  withDraft,
  zoneSummary,
} from "./zone-text";

const zone = (id: string, extra: Partial<DeliveryZone> = {}): DeliveryZone => ({
  id,
  name: id,
  neighborhoods: [],
  cepRanges: [],
  feeCents: null,
  minOrderCents: null,
  etaMinutes: null,
  isActive: true,
  ...extra,
});

const area: DeliveryArea = {
  cityCepRanges: [{ from: "12345000", to: "12345999" }],
  zones: [
    zone("Centro", {
      cepRanges: [{ from: "12345000", to: "12345099" }],
      neighborhoods: ["Centro"],
      feeCents: 0,
      etaMinutes: 30,
    }),
  ],
  defaultFeeCents: 500,
  defaultMinOrderCents: 0,
};

const texts = (zones: DeliveryZone[]) =>
  overlapTexts(findZoneOverlaps(zones), zones);

test("o resumo diz quando é o padrão, e zero é grátis", () => {
  expect(zoneSummary(area.zones[0], area)).toBe(
    "Entrega grátis · Sem pedido mínimo (padrão) · 30 min",
  );
  expect(zoneSummary(zone("Norte", { minOrderCents: 2000 }), area)).toBe(
    `Taxa ${formatBRL(500)} (padrão) · Mínimo ${formatBRL(2000)} · Prazo não informado`,
  );
});

test("a resposta do CEP", () => {
  expect(quoteText(area, "12345", "")).toBe("");
  expect(quoteText(area, "12345-000", "")).toBe(
    "Região Centro: entrega grátis, sem pedido mínimo, prazo de 30 min.",
  );
  expect(quoteText(area, "99999-000", "")).toContain("fora da cidade");
  expect(quoteText(area, "12345-500", "")).toContain("Digite o bairro");
  expect(quoteText(area, "12345-500", "Longe")).toContain("Não entregamos");
  expect(quoteText({ ...area, cityCepRanges: [] }, "12345-500", "")).toContain(
    "CEPs da cidade",
  );
});

test("o cruzamento diz onde, quem vale e por quê", () => {
  expect(
    texts([
      zone("A", { cepRanges: [{ from: "12345000", to: "12345999" }] }),
      zone("B", { cepRanges: [{ from: "12345000", to: "12345099" }] }),
    ]),
  ).toEqual([
    "“A” e “B” se cruzam nos CEPs 12345-000 a 12345-099. Vale “B”, porque a faixa dela é mais estreita.",
  ]);
  expect(
    texts([
      zone("A", {
        cepRanges: [{ from: "12345000", to: "12345000" }],
        neighborhoods: ["Centro"],
      }),
      zone("B", {
        cepRanges: [{ from: "12345000", to: "12345000" }],
        neighborhoods: ["centro"],
      }),
    ]),
  ).toEqual([
    "“A” e “B” se cruzam no CEP 12345-000. Vale “A”, porque vem antes na lista.",
    "“A” e “B” têm o mesmo bairro: Centro. Quando o CEP não está em nenhuma faixa, vale “A”, porque vem antes na lista.",
  ]);
});

test("muitos trechos do mesmo par viram uma frase só, com limite", () => {
  const many = (names: string[]) =>
    names.map((name) => ({
      from: `12345${name}`,
      to: `12345${name}`,
    }));
  const ceps = many(["001", "003", "005", "007", "009"]);
  const neighborhoods = ["Um", "Dois", "Três", "Quatro"];
  const [byCep, byName] = texts([
    zone("A", { cepRanges: ceps, neighborhoods }),
    zone("B", { cepRanges: ceps, neighborhoods }),
  ]);

  expect(byCep).toContain(
    "nos CEPs 12345-001, 12345-003, 12345-005 e mais 2 trechos.",
  );
  expect(byName).toContain("os mesmos bairros: Um, Dois, Três e mais 1.");
});

test("a região em edição entra no lugar dela, e a nova no fim", () => {
  const form = {
    name: "Nova",
    neighborhoods: "Centro",
    cepRanges: [],
    feeCents: null,
    minOrderCents: null,
    etaMinutes: "",
    isActive: true,
  };

  expect(draftZone({ ...form, name: "" }, "nova")).toBeNull();
  const draft = draftZone(form, "nova")!;
  expect(withDraft(area.zones, draft).map(({ id }) => id)).toEqual([
    "Centro",
    "nova",
  ]);
  expect(withDraft([zone("x"), zone("y")], { ...draft, id: "x" })[0].name).toBe(
    "Nova",
  );
});
