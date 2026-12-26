import { PaperEdge } from "@/components/store/paper-edge";
import { hasDelivery } from "@/lib/calculations/delivery";
import { getStoreStatus } from "@/lib/calculations/store-hours";
import { leadMinutes } from "@/lib/checkout/schedule";
import type { Restaurant } from "@/types/restaurant";
import { CheckoutStep, ReviewTitle, steps } from "./checkout-step";
import { ClosedNotice } from "./closed-notice";
import { ScheduleSkeleton } from "./schedule-choice";
import { useSlots } from "./use-schedule";

/**
 * Lugar do formulário enquanto o carrinho chega. Os títulos já são os de
 * verdade, e os blocos têm a altura dos campos para nada mudar de lugar.
 */
export function CheckoutSkeleton({
  restaurant,
}: {
  restaurant: Restaurant;
}) {
  const { isDemo, acceptsPickup, pickupMinutes, payments, operation } =
    restaurant;
  const canDeliver = hasDelivery(restaurant.delivery);
  const { now, slots } = useSlots(
    operation,
    leadMinutes(restaurant, canDeliver ? "delivery" : "pickup", null),
  );
  const canSchedule = slots.length > 0;

  return (
    <>
      <ClosedNotice operation={operation} canSchedule={canSchedule} />
      <div>
        <p role="status" className="sr-only">
          Carregando o pedido
        </p>
        <div
          aria-hidden="true"
          className="lg:grid lg:grid-cols-[minmax(0,1fr)_25rem] lg:items-start lg:gap-x-14"
        >
          <div>
            <CheckoutStep {...steps.customer}>
              <div className="grid animate-pulse gap-5 sm:grid-cols-2">
                <FieldBlock />
                <FieldBlock />
              </div>
            </CheckoutStep>
            <CheckoutStep {...steps.receiving}>
              <div className="animate-pulse">
                {acceptsPickup && canDeliver && (
                  <div className="mb-6 grid gap-2 sm:grid-cols-2">
                    <div className="h-19 rounded-2xl bg-muted" />
                    {/* Com o tempo de preparo, a frase quebra na tela estreita. */}
                    <div
                      className={`h-19 rounded-2xl bg-muted ${pickupMinutes ? "max-[360px]:h-[90.5px]" : ""}`}
                    />
                  </div>
                )}
                {canDeliver ? (
                  <div className="grid gap-5 sm:grid-cols-6">
                    <FieldBlock
                      hasHint={isDemo}
                      className="sm:col-span-3 lg:col-span-2"
                    />
                    <FieldBlock className="sm:col-span-6 lg:col-start-1 lg:col-span-4" />
                    <FieldBlock className="sm:col-span-2" />
                    <FieldBlock className="sm:col-span-4 lg:col-span-3" />
                    <FieldBlock className="sm:col-span-6 lg:col-span-3" />
                    <FieldBlock className="sm:col-span-6" />
                  </div>
                ) : (
                  // As duas linhas da retirada.
                  <div className="h-14 max-w-sm rounded bg-muted" />
                )}
                {now && canSchedule && (
                  <ScheduleSkeleton
                    isOpen={getStoreStatus(operation, now).isOpen}
                    slots={slots}
                  />
                )}
              </div>
            </CheckoutStep>
            <CheckoutStep {...steps.payment}>
              <div className="grid animate-pulse gap-2 lg:grid-cols-3">
                {payments.map((method) => (
                  // A frase do Pix é a mais longa: quebra em mais linhas.
                  <div
                    key={method}
                    className={`rounded-2xl bg-muted lg:h-27.5 ${method === "pix" ? "h-[90.5px] sm:h-19" : "h-19"}`}
                  />
                ))}
              </div>
            </CheckoutStep>
          </div>
          <div className="-mx-5 sm:-mx-8 lg:mx-0">
            <PaperEdge side="top" className="text-muted" />
            <div className="bg-muted px-5 pt-5 pb-6 sm:px-8 lg:px-7">
              <div className="mb-4 flex items-center justify-between gap-4">
                <ReviewTitle />
                {/* O lugar de "Mudar itens": sem ele o título quebra diferente. */}
                <div className="-mr-3 h-12 w-24.75 shrink-0" />
              </div>
              <div className="h-80 animate-pulse rounded-lg bg-foreground/5" />
            </div>
            <div className="hidden lg:block">
              <PaperEdge side="bottom" className="text-muted" />
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

function FieldBlock({
  className = "",
  hasHint = false,
}: {
  className?: string;
  hasHint?: boolean;
}) {
  return (
    <div className={className}>
      <div className="mb-1.5 flex h-6 items-center">
        <div className="h-4 w-28 rounded bg-muted" />
      </div>
      <div className="h-12 rounded-lg bg-muted" />
      {hasHint && (
        <div className="mt-1.5 flex h-5 items-center">
          <div className="h-3.5 w-48 rounded bg-muted" />
        </div>
      )}
    </div>
  );
}
