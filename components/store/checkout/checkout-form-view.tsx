import Link from "next/link";
import { useEffect, useReducer } from "react";
import { useFormContext, useFormState, useWatch } from "react-hook-form";
import { PaperEdge } from "@/components/store/paper-edge";
import { Button } from "@/components/ui/button";
import { useStoreStatus } from "@/hooks/use-store-status";
import { formatBRL, parseBRL } from "@/lib/calculations/money";
import { getStoreStatus } from "@/lib/calculations/store-hours";
import { describeBlocker } from "@/lib/checkout/blocker";
import { announce } from "@/lib/utils/announce";
import type { CartLine } from "@/types/cart";
import type { CheckoutDetails, CheckoutForm } from "@/types/checkout";
import type { Restaurant } from "@/types/restaurant";
import { ReviewTitle } from "./checkout-step";
import { ClosedNotice } from "./closed-notice";
import { CustomerStep } from "./customer-step";
import { OrderSummary } from "./order-summary";
import { PaymentStep } from "./payment-step";
import { ReceivingStep } from "./receiving-step";
import { useCheckoutTotals } from "./use-checkout-totals";

type Props = {
  restaurant: Restaurant;
  lines: CartLine[];
  onReady: (details: CheckoutDetails) => void;
};

/** As etapas de um lado e, do outro, a comanda se preenchendo. */
export function CheckoutFormView({ restaurant, lines, onReady }: Props) {
  const { handleSubmit, getValues, getFieldState, trigger } = useFormContext<
    CheckoutForm,
    unknown,
    CheckoutDetails
  >();
  const { receiving, quote, served, totals } = useCheckoutTotals(
    lines,
    restaurant.delivery,
  );
  const status = useStoreStatus(restaurant.operation);
  const blocker = status && describeBlocker({ status, lines, totals, served });
  // Redesenhar faz o useStoreStatus reler o relógio.
  const [, rereadClock] = useReducer((count: number) => count + 1, 0);

  // O erro fala da taxa e do total de quando apareceu: mudou, confere de novo.
  // Campo ainda não visitado continua sem erro.
  useEffect(() => {
    const { payment, changeFor } = getValues();
    const isChangeFilled = payment === "cash" && changeFor.trim() !== "";
    void trigger(
      (["cep", "neighborhood", "changeFor"] as const).filter(
        (field) =>
          getFieldState(field).error ||
          (field === "changeFor" && isChangeFilled),
      ),
    );
  }, [
    receiving,
    quote?.status,
    served?.zoneId,
    totals.totalCents,
    getValues,
    getFieldState,
    trigger,
  ]);

  function finish(details: CheckoutDetails) {
    // A loja pode ter fechado desde o último desenho da tela.
    const reason = describeBlocker({
      status: getStoreStatus(restaurant.operation, new Date()),
      lines,
      totals,
      served,
    });
    if (reason === null) return onReady(details);
    rereadClock();
    announce(reason);
  }

  return (
    <>
      <ClosedNotice operation={restaurant.operation} />
      <form
        noValidate
        onSubmit={handleSubmit(finish)}
        className="lg:grid lg:grid-cols-[minmax(0,1fr)_25rem] lg:items-start lg:gap-x-14"
      >
        <div>
          <CustomerStep />
          <ReceivingStep
            restaurant={restaurant}
            receiving={receiving}
            quote={quote}
          />
          <PaymentStep
            payments={restaurant.payments}
            receiving={receiving}
            totalCents={totals.totalCents}
          />
        </div>
        <section
          aria-labelledby="comanda"
          className="-mx-5 sm:-mx-8 lg:sticky lg:top-8 lg:mx-0"
        >
          <PaperEdge side="top" className="text-muted" />
          <div className="bg-muted px-5 pt-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-8 lg:px-7">
            <div className="mb-4 flex items-center justify-between gap-4">
              <ReviewTitle id="comanda" />
              <Link
                href="/carrinho"
                className="-mr-3 inline-flex h-12 shrink-0 items-center rounded-full px-3 text-sm font-semibold underline decoration-current/35 underline-offset-4 hover:decoration-current"
              >
                Mudar itens
              </Link>
            </div>
            <Ticket
              lines={lines}
              totals={totals}
              receiving={receiving}
              isServed={served !== null}
              etaMinutes={
                receiving === "pickup"
                  ? restaurant.pickupMinutes
                  : (served?.etaMinutes ?? null)
              }
            />
            <div className="mt-6 border-t-2 border-foreground pt-4">
              {blocker && (
                <p className="mb-3 text-sm font-semibold text-pretty text-destructive">
                  {blocker}
                </p>
              )}
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
                <div>
                  <p className="text-sm text-muted-foreground">
                    {served || receiving === "pickup"
                      ? "Total"
                      : "Total sem a entrega"}
                  </p>
                  <p
                    key={totals.totalCents}
                    className="animate-roll font-display text-2xl/tight tabular-nums"
                  >
                    {formatBRL(totals.totalCents)}
                  </p>
                </div>
                <Button
                  type="submit"
                  size="lg"
                  disabled={blocker !== null}
                  className="grow sm:ml-auto sm:grow-0"
                >
                  Finalizar pedido
                </Button>
              </div>
            </div>
          </div>
          <div className="hidden lg:block">
            <PaperEdge side="bottom" className="text-muted" />
          </div>
        </section>
      </form>
    </>
  );
}

type TicketProps = Pick<
  Parameters<typeof OrderSummary>[0],
  "lines" | "totals" | "isServed" | "etaMinutes"
> &
  Pick<CheckoutForm, "receiving">;

/** Escuta cada tecla sozinha: as etapas ao lado não redesenham junto. */
function Ticket({ receiving, totals, ...props }: TicketProps) {
  const { control } = useFormContext<CheckoutForm>();
  const form = useWatch({ control });
  const { errors } = useFormState({ control, name: "changeFor" });
  const {
    name = "",
    cep = "",
    street = "",
    number = "",
    neighborhood = "",
    complement = "",
    reference = "",
    payment = "",
    changeFor = "",
  } = form;
  const paidCents = payment === "cash" ? parseBRL(changeFor) : null;

  return (
    <OrderSummary
      {...props}
      totals={totals}
      name={name}
      address={
        receiving === "delivery"
          ? { cep, street, number, neighborhood, complement, reference }
          : null
      }
      payment={payment}
      // Recusado no campo, a comanda não anuncia o troco.
      changeForCents={
        !errors.changeFor && paidCents !== null && paidCents > totals.totalCents
          ? paidCents
          : null
      }
    />
  );
}
