import { Bike, Store } from "lucide-react";
import type { ChangeEvent } from "react";
import { useFormContext } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { ChoiceCard } from "@/components/ui/choice-card";
import { Field, FieldError } from "@/components/ui/field";
import {
  hasDelivery,
  normalizeCep,
  quoteDelivery,
} from "@/lib/calculations/delivery";
import { formatBRL } from "@/lib/calculations/money";
import { saveCep } from "@/lib/cart/browser-cart";
import { summarizeDelivery } from "@/lib/restaurant/delivery-text";
import { describeRefusal } from "@/lib/restaurant/quote-text";
import { announce } from "@/lib/utils/announce";
import { applyMask } from "@/lib/utils/apply-mask";
import { maskCep } from "@/lib/utils/masks";
import { maxLengths } from "@/lib/validations/checkout";
import type { CheckoutForm } from "@/types/checkout";
import type { DeliveryQuote, Restaurant } from "@/types/restaurant";
import { CheckoutStep, steps } from "./checkout-step";
import { ScheduleChoice } from "./schedule-choice";
import type { Schedule } from "./use-schedule";

type Props = {
  restaurant: Restaurant;
  receiving: CheckoutForm["receiving"];
  quote: DeliveryQuote | null;
  schedule: Schedule;
};

export function ReceivingStep({
  restaurant,
  receiving,
  quote,
  schedule,
}: Props) {
  const { register, formState } = useFormContext<CheckoutForm>();
  const { delivery, acceptsPickup, pickupMinutes, address } = restaurant;
  const time = summarizeDelivery(delivery)?.time;
  const error = formState.errors.receiving?.message;
  const pickupText = pickupMinutes
    ? `Sem taxa, pronto em cerca de ${pickupMinutes} min`
    : "Sem taxa";

  return (
    <CheckoutStep {...steps.receiving}>
      {acceptsPickup && hasDelivery(delivery) && (
        <div
          role="radiogroup"
          aria-label="Entrega ou retirada"
          aria-describedby={error && "recebimento-erro"}
          className="mb-6 grid gap-2 sm:grid-cols-2"
        >
          <ChoiceCard
            icon={Bike}
            title="Entrega"
            description={time ? `Chega em ${time}` : "No seu endereço"}
            value="delivery"
            {...register("receiving")}
          />
          <ChoiceCard
            icon={Store}
            title="Retirar no balcão"
            description={pickupText}
            value="pickup"
            {...register("receiving")}
          />
        </div>
      )}
      {error && (
        <div id="recebimento-erro" className="mb-6">
          <FieldError>{error}</FieldError>
        </div>
      )}
      {receiving === "delivery" ? (
        <AddressFields restaurant={restaurant} quote={quote} />
      ) : (
        <>
          {/* Sem entrega não há o que escolher: só se diz como é. */}
          {!hasDelivery(delivery) && (
            <p className="mb-2 text-pretty">
              <strong>Retirada no balcão.</strong> {pickupText}.
            </p>
          )}
          <p className="animate-rise text-pretty text-muted-foreground">
            {address ??
              "O endereço do balcão aparece aqui quando o restaurante informar o dele."}
          </p>
        </>
      )}
      {schedule.isOffered && (
        <ScheduleChoice
          schedule={schedule}
          estimate={describeEstimate(restaurant, receiving, quote)}
        />
      )}
    </CheckoutStep>
  );
}

function AddressFields({
  restaurant: { isDemo, delivery, acceptsPickup },
  quote,
}: Pick<Props, "restaurant" | "quote">) {
  const { register, setValue, trigger, formState } =
    useFormContext<CheckoutForm>();
  const { errors } = formState;
  const cep = register("cep");

  async function changeCep(event: ChangeEvent<HTMLInputElement>) {
    applyMask(event.target, maskCep);
    const typed = event.target.value;
    await cep.onChange(event);
    if (!normalizeCep(typed)) return;

    saveCep(typed);
    const known = quoteDelivery(delivery, { cep: typed, neighborhood: "" });
    if (known.status === "served") announce(describeServed(known));
    // Completou os números: se é fora da área, diz já.
    void trigger("cep");
  }

  return (
    <div className="grid animate-rise gap-5 sm:grid-cols-6">
      <Field
        label="CEP"
        required
        inputMode="numeric"
        autoComplete="postal-code"
        placeholder="00000-000"
        className="sm:col-span-3 lg:col-span-2"
        hint={
          quote?.status === "served" ? (
            <strong className="font-semibold text-foreground">
              {describeServed(quote)}
            </strong>
          ) : quote?.status === "not_served" ? (
            describeRefusal(quote.status, {
              acceptsPickup,
              hasNeighborhood: false,
            })
          ) : (
            isDemo && "Na demonstração, use 12345-678."
          )
        }
        error={errors.cep?.message}
        {...cep}
        onChange={changeCep}
      />
      {quote?.status === "outside_city" && acceptsPickup && (
        <Button
          variant="outline"
          size="lg"
          onClick={() => setValue("receiving", "pickup")}
          className="animate-rise sm:col-span-3 sm:mt-7.5 sm:justify-self-start"
        >
          Retirar no balcão
        </Button>
      )}
      <Field
        label="Rua"
        required
        autoComplete="address-line1"
        maxLength={maxLengths.street}
        className="sm:col-span-6 lg:col-start-1 lg:col-span-4"
        error={errors.street?.message}
        {...register("street")}
      />
      <Field
        label="Número"
        required
        autoComplete="off"
        maxLength={maxLengths.number}
        className="sm:col-span-2"
        error={errors.number?.message}
        {...register("number")}
      />
      <Field
        label="Bairro"
        required
        autoComplete="address-level3"
        maxLength={maxLengths.neighborhood}
        className="sm:col-span-4 lg:col-span-3"
        error={errors.neighborhood?.message}
        {...register("neighborhood")}
      />
      <Field
        label="Complemento (opcional)"
        placeholder="Apartamento, bloco, casa"
        autoComplete="address-line2"
        maxLength={maxLengths.complement}
        className="sm:col-span-6 lg:col-span-3"
        error={errors.complement?.message}
        {...register("complement")}
      />
      <Field
        label="Ponto de referência (opcional)"
        placeholder="Perto de quê?"
        autoComplete="off"
        maxLength={maxLengths.reference}
        className="sm:col-span-6"
        error={errors.reference?.message}
        {...register("reference")}
      />
    </div>
  );
}

function describeEstimate(
  { delivery, pickupMinutes }: Restaurant,
  receiving: CheckoutForm["receiving"],
  quote: DeliveryQuote | null,
): string {
  const soon = "Assim que ficar pronto";
  if (receiving === "pickup") {
    return pickupMinutes ? `Pronto em cerca de ${pickupMinutes} min` : soon;
  }
  if (quote?.status === "served") {
    return quote.etaMinutes ? `Chega em cerca de ${quote.etaMinutes} min` : soon;
  }
  const time = summarizeDelivery(delivery)?.time;
  return time ? `Chega em ${time}` : soon;
}

function describeServed({
  zoneName,
  feeCents,
  etaMinutes,
}: Extract<DeliveryQuote, { status: "served" }>): string {
  const fee = feeCents === 0 ? "entrega grátis" : formatBRL(feeCents);
  return `${zoneName}: ${fee}${etaMinutes ? `, cerca de ${etaMinutes} min` : ""}`;
}
