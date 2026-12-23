import { Banknote, CreditCard, QrCode, type LucideIcon } from "lucide-react";
import { useFormContext, useWatch } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { ChoiceCard } from "@/components/ui/choice-card";
import { Field, FieldError } from "@/components/ui/field";
import { formatBRL } from "@/lib/calculations/money";
import { NO_PAYMENTS } from "@/lib/checkout/blocker";
import { suggestChange } from "@/lib/checkout/change";
import type { CheckoutForm } from "@/types/checkout";
import type { Cents } from "@/types/order";
import type { PaymentMethod } from "@/types/restaurant";
import { CheckoutStep, steps } from "./checkout-step";

type Props = {
  payments: PaymentMethod[];
  receiving: CheckoutForm["receiving"];
  totalCents: Cents;
};

const icons: Record<PaymentMethod, LucideIcon> = {
  pix: QrCode,
  cash: Banknote,
  card: CreditCard,
};

export const paymentNames: Record<PaymentMethod, string> = {
  pix: "Pix",
  cash: "Dinheiro",
  card: "Cartão",
};

export function PaymentStep({ payments, receiving, totalCents }: Props) {
  const { register, setValue, formState } = useFormContext<CheckoutForm>();
  const { errors } = formState;
  const chosen = useWatch<CheckoutForm, "payment">({ name: "payment" });

  const place = receiving === "delivery" ? "na entrega" : "no balcão";
  const descriptions: Record<PaymentMethod, string> = {
    pix: "O preparo começa quando o pagamento for confirmado",
    cash: `Você paga ${place}`,
    card: `Crédito ou débito, ${place}`,
  };

  return (
    <CheckoutStep {...steps.payment}>
      {payments.length === 0 ? (
        <p className="text-pretty text-muted-foreground">{NO_PAYMENTS}</p>
      ) : (
        <div
          role="radiogroup"
          aria-label="Forma de pagamento"
          aria-required="true"
          aria-describedby={errors.payment && "pagamento-erro"}
          className="grid gap-2 lg:grid-cols-3"
        >
          {payments.map((method) => (
            <ChoiceCard
              key={method}
              icon={icons[method]}
              title={paymentNames[method]}
              description={descriptions[method]}
              value={method}
              {...register("payment")}
            />
          ))}
        </div>
      )}
      {errors.payment && (
        <div id="pagamento-erro" className="mt-3">
          <FieldError>{errors.payment.message}</FieldError>
        </div>
      )}
      {chosen === "cash" && (
        <div className="mt-6 animate-rise sm:max-w-sm">
          <Field
            label="Troco para quanto?"
            hint="Deixe em branco se não precisar."
            inputMode="decimal"
            autoComplete="off"
            maxLength={12}
            error={errors.changeFor?.message}
            {...register("changeFor")}
          />
          <div className="mt-3 flex flex-wrap gap-2">
            {suggestChange(totalCents).map((cents) => (
              <Button
                key={cents}
                variant="outline"
                size="nav"
                onClick={() =>
                  setValue("changeFor", formatBRL(cents), {
                    shouldValidate: true,
                  })
                }
              >
                {formatBRL(cents)}
              </Button>
            ))}
          </div>
        </div>
      )}
    </CheckoutStep>
  );
}
