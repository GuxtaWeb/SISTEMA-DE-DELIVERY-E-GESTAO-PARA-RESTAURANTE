import { hasDelivery } from "@/lib/calculations/delivery";
import type { Cents } from "@/types/order";
import type { DeliveryArea } from "@/types/restaurant";

export type ZoneView = {
  id: string;
  name: string;
  neighborhoods: string[];
  feeCents: Cents;
  minOrderCents: Cents;
  etaMinutes: number | null;
};

/** As regiões atendidas, já com a taxa e o mínimo que valem em cada uma. */
export function listZones(area: DeliveryArea): ZoneView[] {
  // Nenhuma atende de verdade: mostrá-las seria prometer entrega.
  if (!hasDelivery(area)) return [];
  return area.zones
    .filter(({ isActive }) => isActive)
    .map(({ id, name, neighborhoods, feeCents, minOrderCents, etaMinutes }) => ({
      id,
      name,
      neighborhoods,
      feeCents: feeCents ?? area.defaultFeeCents,
      minOrderCents: minOrderCents ?? area.defaultMinOrderCents,
      etaMinutes,
    }));
}

/** "35 a 60 min", a partir de quanto. Null quando não há entrega. */
export function summarizeDelivery(area: DeliveryArea) {
  const zones = listZones(area);
  if (zones.length === 0) return null;

  const times = zones.flatMap(({ etaMinutes }) => etaMinutes ?? []);
  const [fastest, slowest] = [Math.min(...times), Math.max(...times)];

  return {
    time:
      times.length === 0
        ? null
        : fastest === slowest
          ? `${fastest} min`
          : `${fastest} a ${slowest} min`,
    lowestFeeCents: Math.min(...zones.map(({ feeCents }) => feeCents)),
  };
}
