import { maskCep } from "@/lib/utils/masks";
import type { CepRange, DeliveryZone } from "@/types/restaurant";
import type { CepRangeForm, ZoneForm } from "@/types/settings";

/** A faixa como se digita: com máscara, e um CEP só fica sem o "até". */
export function cepRangeForm({ from, to }: CepRange): CepRangeForm {
  return { from: maskCep(from), to: to === from ? "" : maskCep(to) };
}

/** A região como o editor a abre. */
export function zoneFormOf(zone: DeliveryZone): ZoneForm {
  return {
    name: zone.name,
    neighborhoods: zone.neighborhoods.join("\n"),
    cepRanges: zone.cepRanges.map(cepRangeForm),
    feeCents: zone.feeCents,
    minOrderCents: zone.minOrderCents,
    etaMinutes: zone.etaMinutes?.toString() ?? "",
    isActive: zone.isActive,
  };
}
