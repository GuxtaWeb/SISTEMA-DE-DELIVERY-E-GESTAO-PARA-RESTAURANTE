import Link from "next/link";
import { useFormContext } from "react-hook-form";
import { Field } from "@/components/ui/field";
import { PRIVACY_PATH } from "@/config/privacy";
import { applyMask } from "@/lib/utils/apply-mask";
import { maskPhone } from "@/lib/utils/masks";
import { maxLengths } from "@/lib/validations/checkout";
import type { CheckoutForm } from "@/types/checkout";
import { CheckoutStep, steps } from "./checkout-step";

export function CustomerStep() {
  const { register, formState } = useFormContext<CheckoutForm>();
  const { errors } = formState;
  // Na ordem da tela: é nela que o foco procura o primeiro erro.
  const name = register("name");
  const phone = register("phone");

  return (
    <CheckoutStep {...steps.customer}>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field
          label="Nome"
          required
          autoComplete="name"
          maxLength={maxLengths.name}
          error={errors.name?.message}
          {...name}
        />
        <Field
          label="Telefone com DDD"
          required
          type="tel"
          autoComplete="tel-national"
          placeholder="(11) 91234-5678"
          error={errors.phone?.message}
          {...phone}
          onChange={(event) => {
            applyMask(event.target, maskPhone);
            return phone.onChange(event);
          }}
        />
      </div>
      <p className="mt-3 text-sm text-muted-foreground">
        Usamos seus dados para preparar e entregar o pedido.{" "}
        <Link
          href={PRIVACY_PATH}
          className="inline-flex min-h-12 items-center text-foreground underline underline-offset-4"
        >
          Política de privacidade
        </Link>
      </p>
    </CheckoutStep>
  );
}
