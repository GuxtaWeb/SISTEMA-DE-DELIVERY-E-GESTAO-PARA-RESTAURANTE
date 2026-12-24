import { expect, test } from "vitest";
import type { CepRange, DeliveryZone } from "@/types/restaurant";
import { quoteDelivery } from "./delivery";
import { findZoneOverlaps } from "./zone-overlaps";

const range = (from: number, to: number): CepRange => ({
  from: String(from).padStart(8, "0"),
  to: String(to).padStart(8, "0"),
});

const zone = (id: string, changes: Partial<DeliveryZone> = {}): DeliveryZone => ({
  id,
  name: id,
  neighborhoods: [],
  cepRanges: [],
  feeCents: null,
  minOrderCents: null,
  etaMinutes: null,
  isActive: true,
  ...changes,
});

test("na faixa, vence a mais estreita; no empate, a primeira da lista", () => {
  const wide = zone("larga", { cepRanges: [range(100, 500)] });
  const narrow = zone("estreita", { cepRanges: [range(400, 600)] });
  const twin = zone("gêmea", { cepRanges: [range(400, 600)] });

  expect(findZoneOverlaps([wide, narrow])).toEqual([
    { kind: "cep", zones: ["larga", "estreita"], winnerId: "estreita", ...range(400, 500) },
  ]);
  expect(findZoneOverlaps([narrow, twin])).toEqual([
    { kind: "cep", zones: ["estreita", "gêmea"], winnerId: "estreita", ...range(400, 600) },
  ]);
});

test("no bairro, vence a primeira, com o nome como ela escreveu", () => {
  const first = zone("a", { neighborhoods: ["Jd. São Paulo", "Centro"] });
  const second = zone("b", { neighborhoods: ["JARDIM SAO PAULO", "Jardim São Paulo"] });

  expect(findZoneOverlaps([first, second])).toEqual([
    { kind: "neighborhood", zones: ["a", "b"], winnerId: "a", name: "Jd. São Paulo" },
  ]);
});

test("inativa não cruza, e sem encontro não há cruzamento", () => {
  const one = zone("a", { cepRanges: [range(1, 9)], neighborhoods: ["Centro"] });
  const off = zone("b", { ...one, id: "b", isActive: false });
  const apart = zone("c", { cepRanges: [range(10, 19)], neighborhoods: ["Vila"] });

  expect(findZoneOverlaps([one, off, apart])).toEqual([]);
});

test("com várias faixas, o trecho diz quem leva de fato", () => {
  const two = zone("duas", { cepRanges: [range(100, 900), range(300, 310)] });
  const one = zone("uma", { cepRanges: [range(200, 500)] });

  expect(findZoneOverlaps([two, one])).toEqual([
    { kind: "cep", zones: ["duas", "uma"], winnerId: "uma", ...range(200, 299) },
    { kind: "cep", zones: ["duas", "uma"], winnerId: "duas", ...range(300, 310) },
    { kind: "cep", zones: ["duas", "uma"], winnerId: "uma", ...range(311, 500) },
  ]);
});

/** Sorteio que se repete igual em toda execução. */
function drawer(seed: number) {
  let state = seed;
  return (size: number) => {
    state = (state * 48271) % 2147483647;
    return state % size;
  };
}

test("onde só duas disputam, o vencedor bate com quoteDelivery da área inteira", () => {
  const draw = drawer(42);
  let disputes = 0;

  for (let round = 0; round < 200; round++) {
    const zones = Array.from({ length: 2 + draw(4) }, (_, i) =>
      zone(String(i), {
        isActive: draw(6) > 0,
        cepRanges: Array.from({ length: 1 + draw(3) }, () => {
          const from = draw(200);
          return range(from, from + draw(60));
        }),
      }),
    );
    const area = { cityCepRanges: [], zones, defaultFeeCents: 0, defaultMinOrderCents: 0 };
    const overlaps = findZoneOverlaps(zones);

    for (let attempt = 0; attempt < 30; attempt++) {
      const cep = range(draw(260), 0).from;
      const contenders = zones.filter(
        (z) => z.isActive && z.cepRanges.some((r) => cep >= r.from && cep <= r.to),
      );
      if (contenders.length !== 2) continue;

      const found = overlaps.filter(
        (o) =>
          o.kind === "cep" &&
          o.zones[0] === contenders[0].id &&
          o.zones[1] === contenders[1].id &&
          cep >= o.from &&
          cep <= o.to,
      );
      const quote = quoteDelivery(area, { cep, neighborhood: "" });
      expect(found).toHaveLength(1);
      expect(quote).toMatchObject({ zoneId: found[0].winnerId });
      disputes++;
    }
  }

  expect(disputes).toBeGreaterThan(500);
});
