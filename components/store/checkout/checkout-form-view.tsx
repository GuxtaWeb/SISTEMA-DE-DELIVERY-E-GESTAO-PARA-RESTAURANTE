import Link from "next/link";
import { useEffect, useEffectEvent, useReducer, useRef } from "react";
import { useFormContext, useFormState, useWatch } from "react-hook-form";
import { PhoneLink } from "@/components/store/order/phone-link";
import { PaperEdge } from "@/components/store/paper-edge";
import { Button } from "@/components/ui/button";
import { useCart } from "@/hooks/use-cart";
import { useStoreStatus } from "@/hooks/use-store-status";
import { formatBRL, parseBRL } from "@/lib/calculations/money";
import { getStoreStatus, hasSlots } from "@/lib/calculations/store-hours";
import { describeBlocker } from "@/lib/checkout/blocker";
import { slotGoneText } from "@/lib/checkout/schedule";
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
import { useSchedule } from "./use-schedule";
import type { PlaceOrder, Shown } from "./use-place-order";

type Props = {
  restaurant: Restaurant;
  lines: CartLine[];
  placing: PlaceOrder;
  onReady: (details: CheckoutDetails, shown: Shown) => void;
};

/** As etapas de um lado e, do outro, a comanda se preenchendo. */
export function CheckoutFormView({
  restaurant,
  lines,
  placing,
  onReady,
}: Props) {
  const {
    handleSubmit,
    getValues,
    getFieldState,
    trigger,
    setError,
    setValue,
    watch,
  } = useFormContext<CheckoutForm, unknown, CheckoutDetails>();
  const { isSending, answer, clearAnswer, confirmation } = placing;
  const form = useRef<HTMLFormElement>(null);
  const items = useCart();
  const { receiving, quote, served, totals } = useCheckoutTotals(
    lines,
    restaurant.delivery,
  );
  const status = useStoreStatus(restaurant.operation);
  const schedule = useSchedule(restaurant, receiving, served);
  const canSchedule = schedule.isOffered;
  const blocker =
    status &&
    describeBlocker({
      restaurant,
      status,
      lines,
      totals,
      served,
      canSchedule,
    });
  const zoneId = served?.zoneId ?? null;
  const isConfirming =
    confirmation !== null &&
    confirmation.items === items &&
    confirmation.receiving === receiving &&
    confirmation.zoneId === zoneId;
  // O total novo é o do banco: a página pode estar atrasada.
  const totalCents = isConfirming ? confirmation.totalCents : totals.totalCents;
  const notice =
    // A resposta atualiza a loja: o agendamento pode ter saído junto com o horário.
    (answer?.field === "scheduledFor"
      ? slotGoneText({ isOffered: canSchedule, isOpen: schedule.isOpen })
      : answer?.message) ??
    (isConfirming && !blocker ? confirmation.message : null);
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

  // Só depois do envio: durante ele, as etapas não aceitam foco.
  useEffect(() => {
    if (isSending || !answer?.field) return;
    // O horário recusado sai; o resto do formulário fica.
    if (answer.field === "scheduledFor") setValue("scheduledFor", "");
    setError(answer.field, { message: answer.message });
    focusFirst(form.current, [answer.field]);
    // Mexeu no que foi recusado: o aviso já não fala do que está na tela.
    const { unsubscribe } = watch(clearAnswer);
    return unsubscribe;
  }, [answer, isSending, setError, setValue, watch, clearAnswer]);

  // Ao abrir e a cada bloqueio: sem o botão, tentar de novo não contaria do pedido que entrou.
  const findSent = useEffectEvent(() => void placing.findSent(lines));
  const isBlocked = blocker !== null;
  useEffect(() => findSent(), [isBlocked]);

  function finish(details: CheckoutDetails) {
    // A loja pode ter fechado desde o último desenho da tela.
    const now = new Date();
    const reason = describeBlocker({
      restaurant,
      status: getStoreStatus(restaurant.operation, now),
      lines,
      totals,
      served,
      // Fechada, só passa o que foi marcado.
      canSchedule: details.scheduledFor !== null,
    });
    if (reason === null) {
      return onReady(details, { totalCents, receiving, zoneId, canSchedule });
    }
    rereadClock();
    announce(
      hasSlots(restaurant.operation, now)
        ? `${reason} Dá para escolher um horário.`
        : reason,
    );
  }

  return (
    <>
      <ClosedNotice
        operation={restaurant.operation}
        canSchedule={canSchedule}
      />
      <form
        ref={form}
        noValidate
        onSubmit={(event) => {
          if (!isSending && !blocker) {
            return void handleSubmit(finish, (errors) =>
              focusFirst(form.current, Object.keys(errors)),
            )(event);
          }
          event.preventDefault();
          if (blocker) announce(blocker);
        }}
        className="lg:grid lg:grid-cols-[minmax(0,1fr)_25rem] lg:items-start lg:gap-x-14"
      >
        <div inert={isSending}>
          <CustomerStep />
          <ReceivingStep
            restaurant={restaurant}
            receiving={receiving}
            quote={quote}
            schedule={schedule}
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
          {/* A medida é a da comanda: a da janela não vê a letra ampliada. */}
          <div className="@container bg-muted px-5 pt-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-8 lg:px-7">
            <div className="mb-4 flex items-center justify-between gap-4 @max-[16.5rem]:flex-wrap @max-[16.5rem]:gap-y-0">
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
              scheduleText={schedule.summary}
              etaMinutes={
                receiving === "pickup"
                  ? restaurant.pickupMinutes
                  : (served?.etaMinutes ?? null)
              }
            />
            <div className="mt-6 border-t-2 border-foreground pt-4">
              <div role="alert">
                {notice && (
                  <div className="mb-3 text-sm font-semibold text-pretty text-destructive">
                    <p>{notice}</p>
                    {answer?.link && (
                      <Link
                        href={answer.link.href}
                        className="inline-flex min-h-12 items-center underline underline-offset-4"
                      >
                        {answer.link.label}
                      </Link>
                    )}
                    {answer?.offersPhone && restaurant.phone && (
                      <p className="flex flex-wrap items-center gap-x-2">
                        Ou ligue para o restaurante:
                        <PhoneLink phone={restaurant.phone} />
                      </p>
                    )}
                  </div>
                )}
              </div>
              {/* Com link, a resposta já diz o que resolver. */}
              {blocker && !answer?.link && (
                <p className="mb-3 text-sm font-semibold text-pretty text-destructive">
                  {blocker}
                </p>
              )}
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
                <div>
                  <p className="text-sm text-muted-foreground">
                    {isConfirming || served || receiving === "pickup"
                      ? "Total"
                      : "Total sem a entrega"}
                  </p>
                  <p
                    key={totalCents}
                    className="animate-roll font-display text-2xl/tight tabular-nums @max-[16.5rem]:text-xl/tight"
                  >
                    {formatBRL(totalCents)}
                  </p>
                </div>
                <Button
                  type="submit"
                  size="lg"
                  // aria-disabled, e não disabled, que tiraria o foco do botão.
                  aria-disabled={isSending || blocker !== null || undefined}
                  className="grow @max-[16.5rem]:h-auto @max-[16.5rem]:min-h-12 @max-[16.5rem]:shrink @max-[16.5rem]:px-4 @max-[16.5rem]:py-2 @max-[16.5rem]:whitespace-normal aria-disabled:opacity-50 sm:ml-auto sm:grow-0"
                >
                  <ButtonLabel
                    current={isSending ? 1 : isConfirming ? 2 : 0}
                    labels={[
                      "Finalizar pedido",
                      "Enviando…",
                      `Confirmar ${formatBRL(totalCents)}`,
                    ]}
                  />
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

/**
 * Vai ao primeiro campo da lista na ordem da tela; num grupo, ao marcado. O
 * setFocus do formulário iria sempre ao primeiro rádio registrado. Se o campo já
 * saiu da tela, vai ao botão.
 */
function focusFirst(form: HTMLFormElement | null, fields: string[]) {
  const inputs = [...(form?.elements ?? [])].filter(
    (element) => element instanceof HTMLInputElement,
  );
  // "Para quando" e o horário são a mesma escolha: vale o que estiver na tela.
  const alias: Record<string, string> = {
    when: "scheduledFor",
    scheduledFor: "when",
  };
  const wanted = fields.map((field) =>
    inputs.some(({ name }) => name === field) ? field : alias[field],
  );
  const first = inputs.find(({ name }) => wanted.includes(name));
  if (!first) {
    form?.querySelector<HTMLElement>('[type="submit"]')?.focus();
    return;
  }
  // Horário recusado ainda aparece marcado neste instante: vai ao primeiro.
  const checked =
    first.name !== "scheduledFor" &&
    inputs.find(({ name, checked }) => name === first.name && checked);
  (checked || first).focus();
}

/** Os textos empilhados: o botão tem a largura do maior e não pula. */
function ButtonLabel({
  labels,
  current,
}: {
  labels: string[];
  current: number;
}) {
  return (
    <span className="grid">
      {labels.map((label, index) => (
        <span
          key={label}
          className={`col-start-1 row-start-1 ${index === current ? "" : "invisible"}`}
        >
          {label}
        </span>
      ))}
    </span>
  );
}

type TicketProps = Pick<
  Parameters<typeof OrderSummary>[0],
  "lines" | "totals" | "isServed" | "etaMinutes" | "scheduleText"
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
