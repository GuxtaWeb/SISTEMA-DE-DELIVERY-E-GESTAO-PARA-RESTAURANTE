import type { DeliveryZone } from "@/types/restaurant";
import { normalizeNeighborhood, quoteDelivery } from "./delivery";

export type ZoneOverlap = { zones: [string, string]; winnerId: string } & (
  | { kind: "cep"; from: string; to: string }
  | { kind: "neighborhood"; name: string }
);

/** O que duas regiões ativas disputam, na ordem da lista. */
export function findZoneOverlaps(zones: DeliveryZone[]): ZoneOverlap[] {
  const active = zones.filter((zone) => zone.isActive);
  return active.flatMap((first, index) =>
    active
      .slice(index + 1)
      .flatMap((second) => [
        ...cepOverlaps(first, second),
        ...neighborhoodOverlaps(first, second),
      ]),
  );
}

/** Quem leva é a loja que responde, com a área só destas duas. */
function winner(zones: DeliveryZone[], cep: string, neighborhood = ""): string {
  const quote = quoteDelivery(
    {
      cityCepRanges: [{ from: "00000000", to: "99999999" }],
      zones,
      defaultFeeCents: 0,
      defaultMinOrderCents: 0,
    },
    { cep, neighborhood },
  );
  // Só se chama com um endereço que uma das duas atende.
  return quote.status === "served" ? quote.zoneId : zones[0].id;
}

const toCep = (value: number) => String(value).padStart(8, "0");

/**
 * Trecho a trecho entre os começos e fins das faixas: com várias faixas, quem
 * leva muda no meio do encontro.
 */
function cepOverlaps(first: DeliveryZone, second: DeliveryZone): ZoneOverlap[] {
  const ranges = [...first.cepRanges, ...second.cepRanges];
  const edges = [
    ...new Set(ranges.flatMap(({ from, to }) => [Number(from), Number(to) + 1])),
  ].sort((a, b) => a - b);

  const found: (ZoneOverlap & { kind: "cep" })[] = [];
  for (let index = 0; index + 1 < edges.length; index++) {
    const from = toCep(edges[index]);
    const to = toCep(edges[index + 1] - 1);
    const covers = (zone: DeliveryZone) =>
      zone.cepRanges.some((range) => range.from <= from && to <= range.to);
    if (!covers(first) || !covers(second)) continue;

    const winnerId = winner([first, second], from);
    const last = found.at(-1);
    if (last?.winnerId === winnerId && Number(last.to) + 1 === edges[index]) {
      last.to = to;
    } else {
      const zones: [string, string] = [first.id, second.id];
      found.push({ kind: "cep", zones, winnerId, from, to });
    }
  }
  return found;
}

function neighborhoodOverlaps(
  first: DeliveryZone,
  second: DeliveryZone,
): ZoneOverlap[] {
  const taken = new Set(second.neighborhoods.map(normalizeNeighborhood));
  const shared = new Map<string, string>();
  for (const name of first.neighborhoods) {
    const key = normalizeNeighborhood(name);
    if (key && taken.has(key) && !shared.has(key)) shared.set(key, name);
  }

  const byName = [first, second].map((zone) => ({ ...zone, cepRanges: [] }));
  return [...shared.values()].map((name) => ({
    kind: "neighborhood",
    zones: [first.id, second.id],
    winnerId: winner(byName, "00000000", name),
    name,
  }));
}
