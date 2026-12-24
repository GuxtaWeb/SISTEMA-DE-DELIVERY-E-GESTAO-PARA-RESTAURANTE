import type { ZoneOverlap } from "@/lib/calculations/zone-overlaps";
import type { DeliveryZone } from "@/types/restaurant";
import { overlapTexts } from "./zone-text";

/** Onde duas regiões disputam o mesmo endereço, e qual vale. */
export function ZoneOverlaps({
  overlaps,
  zones,
}: {
  overlaps: ZoneOverlap[];
  zones: DeliveryZone[];
}) {
  if (overlaps.length === 0) return null;

  return (
    <div className="rounded-lg border border-input bg-card p-4 wrap-anywhere">
      <p className="font-semibold">Regiões que se cruzam</p>
      <ul className="mt-2 flex flex-col gap-2 text-sm text-pretty">
        {overlapTexts(overlaps, zones).map((text) => (
          <li key={text}>{text}</li>
        ))}
      </ul>
    </div>
  );
}
