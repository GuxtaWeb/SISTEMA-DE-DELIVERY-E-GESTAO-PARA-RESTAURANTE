import { normalizeCep, quoteDelivery } from "@/lib/calculations/delivery";
import { formatBRL } from "@/lib/calculations/money";
import type { ZoneOverlap } from "@/lib/calculations/zone-overlaps";
import { maskCep } from "@/lib/utils/masks";
import { zoneSchema } from "@/lib/validations/delivery";
import type { DeliveryArea, DeliveryZone } from "@/types/restaurant";
import type { ZoneForm } from "@/types/settings";

/* O que as telas de região dizem. */

/** Taxa, mínimo e prazo numa linha, dizendo o que é o padrão. */
export function zoneSummary(zone: DeliveryZone, area: DeliveryArea): string {
  const usual = (own: number | null) => (own === null ? " (padrão)" : "");
  const fee = zone.feeCents ?? area.defaultFeeCents;
  const min = zone.minOrderCents ?? area.defaultMinOrderCents;
  return [
    (fee === 0 ? "Entrega grátis" : `Taxa ${formatBRL(fee)}`) +
      usual(zone.feeCents),
    (min === 0 ? "Sem pedido mínimo" : `Mínimo ${formatBRL(min)}`) +
      usual(zone.minOrderCents),
    zone.etaMinutes === null ? "Prazo não informado" : `${zone.etaMinutes} min`,
  ].join(" · ");
}

/** A resposta a um CEP; vazia enquanto ele está incompleto. */
export function quoteText(
  area: DeliveryArea,
  cep: string,
  neighborhood: string,
): string {
  if (!normalizeCep(cep)) return "";
  const quote = quoteDelivery(area, { cep, neighborhood });

  if (quote.status === "served") {
    const { zoneName, feeCents, minOrderCents, etaMinutes } = quote;
    const fee =
      feeCents === 0 ? "entrega grátis" : `taxa ${formatBRL(feeCents)}`;
    const min =
      minOrderCents === 0
        ? "sem pedido mínimo"
        : `pedido mínimo ${formatBRL(minOrderCents)}`;
    const eta =
      etaMinutes === null
        ? "prazo não informado"
        : `prazo de ${etaMinutes} min`;
    return `Região ${zoneName}: ${fee}, ${min}, ${eta}.`;
  }
  if (quote.status === "outside_city") {
    return area.cityCepRanges.length === 0
      ? "Nenhuma região tem a faixa deste CEP, e os CEPs da cidade ainda não foram informados."
      : "Este CEP está fora da cidade. Não entregamos.";
  }
  return neighborhood.trim()
    ? "Não entregamos: nem o CEP nem o bairro estão em uma região ativa."
    : "Nenhuma região tem a faixa deste CEP. Digite o bairro, que pode decidir.";
}

/** Quantos trechos ou bairros cabem numa frase. */
const SHOWN = 3;

function listed(items: string[], more: (rest: number) => string): string {
  const rest = items.length - SHOWN;
  return items.slice(0, SHOWN).join(", ") + (rest > 0 ? more(rest) : "");
}

/** A largura da faixa mais estreita da região naquele CEP. */
function narrowest(zone: DeliveryZone, cep: string): number {
  return Math.min(
    ...zone.cepRanges
      .filter(({ from, to }) => cep >= from && cep <= to)
      .map(({ from, to }) => Number(to) - Number(from)),
  );
}

/** Uma frase por par de regiões, vencedora e motivo. */
export function overlapTexts(
  overlaps: ZoneOverlap[],
  zones: DeliveryZone[],
): string[] {
  const byId = new Map(zones.map((zone) => [zone.id, zone]));
  const groups = new Map<
    string,
    { overlap: ZoneOverlap; isNarrower: boolean; where: string[] }
  >();

  for (const overlap of overlaps) {
    const [first, second] = overlap.zones.map((id) => byId.get(id)!);
    const isNarrower =
      overlap.kind === "cep" &&
      narrowest(first, overlap.from) !== narrowest(second, overlap.from);
    const key = [
      overlap.kind,
      ...overlap.zones,
      overlap.winnerId,
      isNarrower,
    ].join();
    const group = groups.get(key) ?? { overlap, isNarrower, where: [] };
    groups.set(key, group);
    group.where.push(
      overlap.kind === "neighborhood"
        ? overlap.name
        : overlap.from === overlap.to
          ? maskCep(overlap.from)
          : `${maskCep(overlap.from)} a ${maskCep(overlap.to)}`,
    );
  }

  return [...groups.values()].map(({ overlap, isNarrower, where }) => {
    const [first, second] = overlap.zones.map((id) => byId.get(id)!.name);
    const pair = `“${first}” e “${second}”`;
    const winner = `“${byId.get(overlap.winnerId)!.name}”`;

    if (overlap.kind === "neighborhood") {
      const what = where.length > 1 ? "os mesmos bairros" : "o mesmo bairro";
      const names = listed(where, (rest) => ` e mais ${rest}`);
      return `${pair} têm ${what}: ${names}. Quando o CEP não está em nenhuma faixa, vale ${winner}, porque vem antes na lista.`;
    }
    const isOne = where.length === 1 && !where[0].includes(" a ");
    const places = listed(
      where,
      (rest) => ` e mais ${rest} ${rest > 1 ? "trechos" : "trecho"}`,
    );
    const why = isNarrower
      ? "a faixa dela é mais estreita"
      : "vem antes na lista";
    return `${pair} se cruzam ${isOne ? "no CEP" : "nos CEPs"} ${places}. Vale ${winner}, porque ${why}.`;
  });
}

/** A região como está sendo escrita, ou null enquanto o formulário não vale. */
export function draftZone(form: ZoneForm, id: string): DeliveryZone | null {
  const parsed = zoneSchema.safeParse(form);
  if (!parsed.success) return null;
  const zone = parsed.data;
  return {
    id,
    name: zone.name,
    neighborhoods: zone.neighborhoods as string[],
    cepRanges: zone.cep_ranges as DeliveryZone["cepRanges"],
    feeCents: zone.fee_cents ?? null,
    minOrderCents: zone.min_order_cents ?? null,
    etaMinutes: zone.eta_minutes ?? null,
    isActive: zone.is_active ?? true,
  };
}

/** No lugar dela, para a ordem desempatar como na loja; a nova vai ao fim. */
export function withDraft(
  zones: DeliveryZone[],
  draft: DeliveryZone,
): DeliveryZone[] {
  return zones.some(({ id }) => id === draft.id)
    ? zones.map((zone) => (zone.id === draft.id ? draft : zone))
    : [...zones, draft];
}
