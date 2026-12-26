import { plainText } from "@/lib/utils/plain-text";
import type {
  CepRange,
  DeliveryArea,
  DeliveryQuote,
  DeliveryZone,
} from "@/types/restaurant";

export type DeliveryAddress = { cep: string; neighborhood: string };

const ABBREVIATIONS: Record<string, string> = {
  jd: "jardim",
  pq: "parque",
  res: "residencial",
  sta: "santa",
  sto: "santo",
  vl: "vila",
};

/** Só os 8 dígitos, ou null se o CEP estiver incompleto. */
export function normalizeCep(typed: string): string | null {
  const digits = typed.replace(/\D/g, "");
  return digits.length === 8 ? digits : null;
}

/** "Jd. São Paulo" e "JARDIM SAO PAULO" viram o mesmo texto. */
export function normalizeNeighborhood(typed: string): string {
  const [first, ...rest] = plainText(typed).split(" ");
  return [ABBREVIATIONS[first] ?? first, ...rest].join(" ");
}

/**
 * O CEP manda; o nome do bairro só decide dentro da faixa da cidade, porque
 * "Centro" existe em todas.
 */
export function quoteDelivery(
  area: DeliveryArea,
  address: DeliveryAddress,
): DeliveryQuote {
  const cep = normalizeCep(address.cep);
  if (!cep) return { status: "invalid_cep" };

  const zones = area.zones.filter((zone) => zone.isActive);
  const zoneByCep = findByCep(zones, cep);
  if (zoneByCep) return toQuote(zoneByCep, area);

  const isInCity = area.cityCepRanges.some((range) => contains(range, cep));
  if (!isInCity) return { status: "outside_city" };

  const zoneByName = findByNeighborhood(zones, address.neighborhood);
  return zoneByName ? toQuote(zoneByName, area) : { status: "not_served" };
}

/**
 * Se a região aceita algum endereço. Só com bairros, depende dos CEPs da
 * cidade: sem eles, todo endereço é recusado.
 */
export function servesZone(
  { isActive, cepRanges, neighborhoods }: DeliveryZone,
  { cityCepRanges }: DeliveryArea,
): boolean {
  return (
    isActive &&
    (cepRanges.length > 0 ||
      (cityCepRanges.length > 0 &&
        neighborhoods.some((name) => normalizeNeighborhood(name) !== "")))
  );
}

/** Se há endereço que a loja aceite. */
export function hasDelivery(area: DeliveryArea): boolean {
  return area.zones.some((zone) => servesZone(zone, area));
}

/** Entre faixas sobrepostas, a mais estreita é a mais específica. */
function findByCep(
  zones: DeliveryZone[],
  cep: string,
): DeliveryZone | undefined {
  const [narrowest] = zones
    .flatMap((zone) => zone.cepRanges.map((range) => ({ zone, range })))
    .filter(({ range }) => contains(range, cep))
    .sort((a, b) => width(a.range) - width(b.range));
  return narrowest?.zone;
}

function findByNeighborhood(
  zones: DeliveryZone[],
  typed: string,
): DeliveryZone | undefined {
  const name = normalizeNeighborhood(typed);
  if (!name) return undefined;
  return zones.find((zone) =>
    zone.neighborhoods.some((known) => normalizeNeighborhood(known) === name),
  );
}

function toQuote(zone: DeliveryZone, area: DeliveryArea): DeliveryQuote {
  return {
    status: "served",
    zoneId: zone.id,
    zoneName: zone.name,
    feeCents: zone.feeCents ?? area.defaultFeeCents,
    minOrderCents: zone.minOrderCents ?? area.defaultMinOrderCents,
    etaMinutes: zone.etaMinutes,
  };
}

function contains(range: CepRange, cep: string): boolean {
  return cep >= range.from && cep <= range.to;
}

function width(range: CepRange): number {
  return Number(range.to) - Number(range.from);
}
