import { Bike, ShoppingBag } from "lucide-react";
import { StoreStatus } from "@/components/store/store-status";
import { formatBRL } from "@/lib/calculations/money";
import { summarizeDelivery } from "@/lib/restaurant/delivery-text";
import type { Restaurant } from "@/types/restaurant";

/** O que todo mundo quer saber antes de escolher: está aberto? demora? */
export function QuickFacts({ restaurant }: { restaurant: Restaurant }) {
  const { operation, delivery, acceptsPickup, pickupMinutes } = restaurant;
  const summary = summarizeDelivery(delivery);

  return (
    <ul className="section flex flex-wrap items-center gap-x-8 gap-y-2 pt-6 text-sm sm:text-base">
      <li>
        <StoreStatus operation={operation} />
      </li>
      {summary && (
        <li className="flex items-center gap-2">
          <Bike className="size-5 shrink-0 text-primary" strokeWidth={1.75} />
          <span>
            Entrega{summary.time && ` em ${summary.time}`}, a partir de{" "}
            {formatBRL(summary.lowestFeeCents)}
          </span>
        </li>
      )}
      {acceptsPickup && (
        <li className="flex items-center gap-2">
          <ShoppingBag className="size-5 shrink-0 text-primary" strokeWidth={1.75} />
          Retirada{pickupMinutes && ` em ${pickupMinutes} min`}, sem taxa
        </li>
      )}
    </ul>
  );
}
