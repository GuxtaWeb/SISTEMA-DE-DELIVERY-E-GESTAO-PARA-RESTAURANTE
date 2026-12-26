import { io } from "next/cache";
import { Suspense, type ReactNode } from "react";
import { LeaderLine } from "@/components/store/leader-line";
import { PaperEdge } from "@/components/store/paper-edge";
import { formatBRL } from "@/lib/calculations/money";
import { getLocalWeekday } from "@/lib/calculations/store-hours";
import { listZones } from "@/lib/restaurant/delivery-text";
import { listWeek, NO_HOURS } from "@/lib/restaurant/hours-text";
import type { Operation, Restaurant } from "@/types/restaurant";
import { SectionTitle } from "./section-title";

/** Com a letra grande, o valor que não cabe ao lado do nome desce uma linha. */
const stacked = "max-[19rem]:flex-wrap max-[19rem]:wrap-anywhere";

/**
 * Onde entrega, por quanto, e quando abre. Sem entrega nem retirada, fica só a
 * comanda dos horários.
 */
export function VisitInfo({ restaurant }: { restaurant: Restaurant }) {
  const { operation, delivery, acceptsPickup, pickupMinutes, isDemo } =
    restaurant;
  const zones = listZones(delivery);
  const hasZones = zones.length > 0;
  const hasReceiving = hasZones || acceptsPickup;

  return (
    <section
      id="entrega"
      aria-labelledby="entrega-titulo"
      className="-scroll-mt-3 bg-muted"
    >
      <div className="section py-16 sm:py-24">
        <SectionTitle
          id="entrega-titulo"
          title={hasZones ? "Até a sua porta" : "Horários"}
        />
        <div
          className={
            hasReceiving
              ? "mt-8 grid grid-cols-[minmax(0,1fr)] items-start gap-8 lg:grid-cols-[1.25fr_1fr] lg:gap-10"
              : // Uma comanda só, sem coluna vazia ao lado.
                "mt-8 max-w-xl"
          }
        >
          {hasReceiving && (
            <Ticket title={hasZones ? "Onde entregamos" : "Retirada"}>
              {hasZones && (
                <ul>
                  {zones.map((zone) => (
                    <li
                      key={zone.id}
                      className="border-t border-dashed border-foreground/25 py-4 first:border-0 first:pt-0"
                    >
                      <LeaderLine
                        className={stacked}
                        label={
                          <span className="text-lg font-bold">{zone.name}</span>
                        }
                        value={
                          <span className="text-lg font-bold">
                            {zone.feeCents === 0
                              ? "Grátis"
                              : formatBRL(zone.feeCents)}
                          </span>
                        }
                      />
                      <p className="mt-0.5 text-muted-foreground">
                        {zone.neighborhoods.join(", ")}
                      </p>
                      {(zone.etaMinutes || zone.minOrderCents > 0) && (
                        <p className="text-muted-foreground">
                          {zone.etaMinutes &&
                            `Cerca de ${zone.etaMinutes} min. `}
                          {zone.minOrderCents > 0 &&
                            `Pedido mínimo de ${formatBRL(zone.minOrderCents)}.`}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              {acceptsPickup && (
                <p
                  className={
                    hasZones
                      ? "border-t border-dashed border-foreground/25 pt-4"
                      : undefined
                  }
                >
                  <strong>Retirada no balcão</strong>
                  {pickupMinutes && ` em cerca de ${pickupMinutes} min`}, sem
                  taxa e sem pedido mínimo.
                </p>
              )}
              {hasZones && isDemo && (
                <p className="mt-4 text-sm text-muted-foreground">
                  Bairros, taxas e prazos de exemplo.
                </p>
              )}
            </Ticket>
          )}
          <Ticket title="Quando abrimos">
            {operation.shifts.length === 0 ? (
              <p>{NO_HOURS}</p>
            ) : (
              <Suspense fallback={<Week operation={operation} today={null} />}>
                <CurrentWeek operation={operation} />
              </Suspense>
            )}
          </Ticket>
        </div>
      </div>
    </section>
  );
}

function Ticket({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="reveal">
      <div className="rounded-t-[1.25rem] bg-card px-[min(1.5rem,7.5vw)] pt-6 pb-8 wrap-break-word sm:px-8 sm:pt-8">
        <h3 className="mb-5 border-b-2 border-foreground pb-3 font-display text-xl">
          {title}
        </h3>
        {children}
      </div>
      <PaperEdge side="bottom" className="text-card" />
    </div>
  );
}

async function CurrentWeek({ operation }: { operation: Operation }) {
  await io();
  return (
    <Week
      operation={operation}
      today={getLocalWeekday(new Date(), operation.timeZone)}
    />
  );
}

function Week({
  operation,
  today,
}: {
  operation: Operation;
  today: number | null;
}) {
  return (
    <ul className="space-y-1">
      {listWeek(operation.shifts).map(({ weekday, name, hours }) => (
        <li
          key={weekday}
          aria-current={weekday === today ? "date" : undefined}
          className="-mx-3 rounded-xl px-3 py-1.5 aria-[current]:bg-accent aria-[current]:font-bold"
        >
          <LeaderLine
            className={stacked}
            label={
              <span>
                {name}
                {weekday === today && ", hoje"}
              </span>
            }
            value={hours}
          />
        </li>
      ))}
    </ul>
  );
}
