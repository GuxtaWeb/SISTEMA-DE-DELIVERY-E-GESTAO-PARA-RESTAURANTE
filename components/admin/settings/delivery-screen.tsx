"use client";

import Link from "next/link";
import { useState } from "react";
import { Controller } from "react-hook-form";
import { FormCard, PanelForm } from "@/components/admin/form";
import { useSavedForm } from "@/components/admin/use-saved-form";
import { buttonVariants } from "@/components/ui/button";
import { MoneyField } from "@/components/ui/money-field";
import { notify } from "@/components/ui/notices";
import { Switch } from "@/components/ui/switch";
import wrap from "@/components/ui/wrap.module.css";
import { trySave } from "@/lib/panel/save";
import { deliverySchema } from "@/lib/validations/delivery";
import type { SaveResult } from "@/types/panel";
import type { DeliveryForm } from "@/types/settings";
import { CepRangesField } from "./cep-ranges-field";

type Props = {
  initial: DeliveryForm;
  save: (
    form: DeliveryForm,
  ) => Promise<SaveResult<keyof DeliveryForm, DeliveryForm>>;
};

export function DeliveryScreen({ initial, save }: Props) {
  const [error, setError] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    discard,
    accept,
    setError: setFieldError,
    formState: { isDirty, isSubmitting },
  } = useSavedForm(deliverySchema, initial);

  const submit = handleSubmit(async (sent) => {
    setError(null);
    const result = await trySave(() => save(sent));
    if (!result.ok) {
      const { field } = result;
      // A chave não tem onde mostrar erro: o motivo vai para a barra.
      if (field && field !== "acceptsPickup") {
        setFieldError(field, { message: result.error }, { shouldFocus: true });
      } else setError(result.error);
      return;
    }
    accept(result.data, sent);
    notify.saved("Entrega e retirada salvas");
  });

  return (
    <PanelForm
      onSubmit={submit}
      isDirty={isDirty}
      isSaving={isSubmitting}
      error={error}
      onDiscard={() => {
        setError(null);
        discard();
      }}
    >
      <FormCard title="Retirada no balcão">
        <Controller
          control={control}
          name="acceptsPickup"
          render={({ field }) => (
            <Switch
              label="Aceita retirada"
              hint="O cliente busca o pedido na loja."
              checked={field.value}
              onCheckedChange={(checked) => {
                setError(null);
                field.onChange(checked);
              }}
            />
          )}
        />
      </FormCard>

      <FormCard
        title="Valores padrão"
        description="Valem para a região que não tem os seus."
      >
        <Controller
          control={control}
          name="defaultFeeCents"
          render={({ field, fieldState }) => (
            <MoneyField
              ref={field.ref}
              label="Taxa de entrega"
              hint="0 é entrega grátis."
              value={field.value}
              onValueChange={field.onChange}
              onBlur={field.onBlur}
              error={fieldState.error?.message}
            />
          )}
        />
        <Controller
          control={control}
          name="defaultMinOrderCents"
          render={({ field, fieldState }) => (
            <MoneyField
              ref={field.ref}
              label="Pedido mínimo"
              hint="0 é sem pedido mínimo."
              value={field.value}
              onValueChange={field.onChange}
              onBlur={field.onBlur}
              error={fieldState.error?.message}
            />
          )}
        />
      </FormCard>

      <FormCard
        title="CEPs da cidade"
        description="O nome de um bairro só vale dentro destes CEPs, porque há bairros com o mesmo nome em toda cidade."
      >
        <Controller
          control={control}
          name="cityCepRanges"
          render={({ field, fieldState }) => (
            <CepRangesField
              focusRef={field.ref}
              value={field.value}
              onChange={field.onChange}
              error={fieldState.error}
            />
          )}
        />
      </FormCard>

      <FormCard
        title="Regiões de entrega"
        description="Os bairros e CEPs que você atende, com a taxa de cada um."
      >
        <Link
          href="/admin/configuracoes/regioes"
          className={buttonVariants({
            variant: "outline",
            size: "lg",
            className: `${wrap.button} w-fit`,
          })}
        >
          Ver as regiões
        </Link>
      </FormCard>
    </PanelForm>
  );
}
