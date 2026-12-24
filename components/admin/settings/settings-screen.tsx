"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState, type ChangeEvent } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { FormCard, PanelForm } from "@/components/admin/form";
import { PhotoField } from "@/components/admin/photo-field";
import { Field } from "@/components/ui/field";
import { notify } from "@/components/ui/notices";
import { Switch } from "@/components/ui/switch";
import { TextAreaField } from "@/components/ui/textarea-field";
import { trySave } from "@/lib/panel/save";
import { sendPhotoTo } from "@/lib/photos/send-photo";
import { applyMask } from "@/lib/utils/apply-mask";
import { maskPhone } from "@/lib/utils/masks";
import { formatPhone } from "@/lib/utils/phone";
import { PHOTO_MISSING } from "@/lib/validations/photo";
import { settingsLimits, settingsSchema } from "@/lib/validations/settings";
import type { SaveResult } from "@/types/panel";
import type { SettingsForm } from "@/types/settings";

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

/** A tela guardada pelo Next reaparece com o salvo de agora, sem apagar o digitado. */
export const formOptions = (initial: SettingsForm) => ({
  defaultValues: shown(initial),
  values: shown(initial),
  resetOptions: { keepDirtyValues: true },
});

/** O que se mexeu enquanto a ação gravava o que foi mandado. */
export function changedWhileSaving(
  now: SettingsForm,
  sent: SettingsForm,
): (keyof SettingsForm)[] {
  return (Object.keys(now) as (keyof SettingsForm)[]).filter((key) =>
    // A foto é um objeto, e o que foi mandado é uma cópia: vale o caminho.
    key === "logo"
      ? now.logo?.path !== sent.logo?.path
      : now[key] !== sent[key],
  );
}

/** 0800 não tem DDD: a máscara o estragaria. */
function maskTyped({ target }: ChangeEvent<HTMLInputElement>) {
  if (!target.value.startsWith("0")) applyMask(target, maskPhone);
}

export function SettingsScreen({ initial, save }: Props) {
  const [error, setError] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [isWaiting, setIsWaiting] = useState(false);
  // O pedido de esperar sai sozinho quando o envio acaba.
  if (isWaiting && !isSending) setIsWaiting(false);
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
    ...formOptions(initial),
  });
  const acceptsSchedule = useWatch({ control, name: "acceptsSchedule" });

  const submit = handleSubmit(async (sent) => {
    setError(null);
    if (isSending) return setIsWaiting(true);
    const result = await trySave(() => save(sent));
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
    // O `reset` herda o `resetOptions`: aqui e no descarte, é preciso desligar.
    reset(shown(result.data), { keepDirtyValues: false });
    // O que se mexeu enquanto salvava continua, como não salvo.
    for (const key of changedWhileSaving(now, sent)) {
      setValue(key, now[key], { shouldDirty: true });
    }
    notify.saved("Restaurante salvo");
  });

  return (
    <PanelForm
      onSubmit={submit}
      isDirty={isDirty}
      isSaving={isSubmitting}
      error={isWaiting ? "Espere a foto terminar de enviar." : error}
      onDiscard={() => {
        setError(null);
        reset(undefined, { keepDirtyValues: false });
      }}
    >
      <FormCard title="Seu restaurante">
        <Controller
          control={control}
          name="logo"
          render={({ field }) => (
            <PhotoField
              ref={field.ref}
              label="Logotipo"
              hint="De preferência sem fundo. Aparece no alto da loja."
              shape="logo"
              // Foto guardada com medida estranha não pode barrar em silêncio.
              error={errors.logo && (errors.logo.message ?? PHOTO_MISSING)}
              value={field.value}
              onChange={field.onChange}
              upload={sendPhotoTo("marca")}
              onBusyChange={setIsSending}
            />
          )}
        />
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
