"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState, type ChangeEvent } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { FormCard, PanelForm } from "@/components/admin/form";
import { Field } from "@/components/ui/field";
import { notify } from "@/components/ui/notices";
import { Switch } from "@/components/ui/switch";
import { TextAreaField } from "@/components/ui/textarea-field";
import { applyMask } from "@/lib/utils/apply-mask";
import { maskPhone } from "@/lib/utils/masks";
import { formatPhone } from "@/lib/utils/phone";
import { settingsLimits, settingsSchema } from "@/lib/validations/settings";
import type { SaveResult } from "@/types/panel";
import type { SettingsForm } from "@/types/settings";
import { attempt } from "./attempt";

type Props = {
  initial: SettingsForm;
  save: (
    form: SettingsForm,
  ) => Promise<SaveResult<keyof SettingsForm, SettingsForm>>;
};

/** O banco guarda só os dígitos. */
const shown = (values: SettingsForm): SettingsForm => ({
  ...values,
  phone: formatPhone(values.phone),
  whatsapp: formatPhone(values.whatsapp),
});

/** 0800 não tem DDD: a máscara o estragaria. */
function maskTyped({ target }: ChangeEvent<HTMLInputElement>) {
  if (!target.value.startsWith("0")) applyMask(target, maskPhone);
}

export function SettingsScreen({ initial, save }: Props) {
  const [error, setError] = useState<string | null>(null);
  const {
    register,
    control,
    handleSubmit,
    reset,
    getValues,
    setValue,
    setError: setFieldError,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<SettingsForm>({
    // `raw`: a ação recebe o que foi digitado e confere de novo.
    resolver: zodResolver(settingsSchema, undefined, { raw: true }),
    defaultValues: shown(initial),
  });
  const acceptsSchedule = useWatch({ control, name: "acceptsSchedule" });

  const submit = handleSubmit(async (sent) => {
    setError(null);
    const result = await attempt(() => save(sent));
    if (!result.ok) {
      const { field } = result;
      // Campo escondido ou sem foco: o motivo vai para a barra.
      const isOnScreen =
        field &&
        field !== "acceptsSchedule" &&
        (field !== "scheduleDays" || sent.acceptsSchedule);
      if (isOnScreen) {
        setFieldError(field, { message: result.error }, { shouldFocus: true });
      } else setError(result.error);
      return;
    }
    const now = getValues();
    reset(shown(result.data));
    // O que se digitou enquanto salvava continua, como não salvo.
    for (const key of Object.keys(now) as (keyof SettingsForm)[]) {
      if (now[key] !== sent[key]) {
        setValue(key, now[key], { shouldDirty: true });
      }
    }
    notify.saved("Restaurante salvo");
  });

  return (
    <PanelForm
      onSubmit={submit}
      isDirty={isDirty}
      isSaving={isSubmitting}
      error={error}
      onDiscard={() => {
        setError(null);
        reset();
      }}
    >
      <FormCard title="Seu restaurante">
        {/* O logotipo entra aqui: PhotoField shape="logo". */}
        <Field
          label="Nome"
          hint="Aparece no alto e no rodapé da loja e no título das páginas."
          autoComplete="organization"
          maxLength={settingsLimits.name}
          error={errors.name?.message}
          {...register("name")}
        />
        <TextAreaField
          label="Descrição"
          hint="Uma frase sobre a casa. Aparece na loja e quando o link é compartilhado."
          maxLength={settingsLimits.description}
          error={errors.description?.message}
          {...register("description")}
        />
      </FormCard>

      <FormCard title="Contato">
        <Field
          label="Telefone"
          hint="Aparece no rodapé da loja, para ligar."
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          error={errors.phone?.message}
          {...register("phone", { onChange: maskTyped })}
        />
        <Field
          label="WhatsApp"
          hint="Vira um botão de conversa na loja."
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          error={errors.whatsapp?.message}
          {...register("whatsapp", { onChange: maskTyped })}
        />
        <TextAreaField
          label="Endereço"
          hint="Aparece no rodapé da loja: é onde se retira o pedido."
          autoComplete="street-address"
          maxLength={settingsLimits.address}
          error={errors.address?.message}
          {...register("address")}
        />
      </FormCard>

      <FormCard title="Preparo e agendamento">
        <Field
          label="Tempo de preparo, em minutos"
          hint="Aparece na loja para quem vai retirar no balcão."
          inputMode="numeric"
          autoComplete="off"
          error={errors.pickupMinutes?.message}
          {...register("pickupMinutes")}
        />
        <Controller
          control={control}
          name="acceptsSchedule"
          render={({ field }) => (
            <Switch
              label="Aceita agendamento"
              hint="O cliente pode marcar o dia e a hora ao fechar o pedido."
              checked={field.value}
              onCheckedChange={field.onChange}
            />
          )}
        />
        {acceptsSchedule && (
          <Field
            label="Quantos dias à frente"
            hint="De 1 a 14."
            inputMode="numeric"
            autoComplete="off"
            error={errors.scheduleDays?.message}
            {...register("scheduleDays")}
          />
        )}
      </FormCard>
    </PanelForm>
  );
}
