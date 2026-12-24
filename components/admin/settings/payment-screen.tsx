"use client";

import { useState } from "react";
import { Controller, useWatch } from "react-hook-form";
import { FormCard, PanelForm } from "@/components/admin/form";
import { useSavedForm } from "@/components/admin/use-saved-form";
import { CopyCode } from "@/components/store/order/copy-code";
import { Field } from "@/components/ui/field";
import { notify } from "@/components/ui/notices";
import { SelectField } from "@/components/ui/select-field";
import { Switch } from "@/components/ui/switch";
import { trySave } from "@/lib/panel/save";
import { PIX_CITY_MAX, PIX_NAME_MAX, testPixCode } from "@/lib/pix/code";
import { paymentSchema } from "@/lib/validations/payment";
import type { SaveResult } from "@/types/panel";
import type { PaymentForm, PixKeyType } from "@/types/settings";

type Props = {
  initial: PaymentForm;
  save: (
    form: PaymentForm,
  ) => Promise<SaveResult<keyof PaymentForm, PaymentForm>>;
};

const METHODS = [
  { name: "pix", label: "Pix", hint: "Pago pelo aplicativo do banco." },
  { name: "cash", label: "Dinheiro", hint: "Na entrega ou no balcão." },
  { name: "card", label: "Cartão", hint: "Na entrega ou no balcão." },
] as const;

const KEYS = {
  cpf: {
    label: "CPF",
    hint: "Os 11 números, com ou sem pontos.",
    inputMode: "numeric",
    type: "text",
    placeholder: "000.000.000-00",
  },
  cnpj: {
    label: "CNPJ",
    hint: "Os 14 caracteres, com ou sem pontos e barra.",
    inputMode: "text",
    type: "text",
    placeholder: "00.000.000/0000-00",
  },
  phone: {
    label: "Celular",
    hint: "Com o DDD.",
    inputMode: "tel",
    type: "tel",
    placeholder: "(00) 90000-0000",
  },
  email: {
    label: "E-mail",
    hint: "O e-mail cadastrado como chave no seu banco.",
    inputMode: "email",
    type: "email",
    placeholder: "voce@example.com",
  },
  random: {
    label: "Chave aleatória",
    hint: "O código com traços que o seu banco criou.",
    inputMode: "text",
    type: "text",
    placeholder: "00000000-0000-0000-0000-000000000000",
  },
} as const;

const KEY_OPTIONS = (Object.keys(KEYS) as PixKeyType[]).map((value) => ({
  value,
  label: KEYS[value].label,
}));

/** O copia e cola de 1 centavo, ou null enquanto os dados do Pix não valem. */
export function testCode(form: PaymentForm): string | null {
  const parsed = paymentSchema.safeParse({ ...form, pix: true });
  if (!parsed.success) return null;
  const { pix_key, pix_name, pix_city } = parsed.data;
  if (!pix_key || !pix_name || !pix_city) return null;
  return testPixCode({ key: pix_key, name: pix_name, city: pix_city });
}

export function PaymentScreen({ initial, save }: Props) {
  const [error, setError] = useState<string | null>(null);
  const {
    register,
    control,
    handleSubmit,
    discard,
    accept,
    clearErrors,
    setError: setFieldError,
    formState: { errors, isDirty, isSubmitting },
  } = useSavedForm(paymentSchema, initial);
  const values = useWatch({ control }) as PaymentForm;
  const key = values.pixKeyType ? KEYS[values.pixKeyType] : null;
  const code = testCode(values);

  const submit = handleSubmit(async (sent) => {
    setError(null);
    const result = await trySave(() => save(sent));
    if (!result.ok) {
      const { field } = result;
      // Chave liga e desliga, ou campo escondido: o motivo vai para a barra.
      const isOnScreen =
        field &&
        field !== "pix" &&
        field !== "cash" &&
        field !== "card" &&
        (field !== "pixKey" || sent.pixKeyType !== "");
      if (isOnScreen) {
        setFieldError(field, { message: result.error }, { shouldFocus: true });
      } else setError(result.error);
      return;
    }
    accept(result.data, sent);
    notify.saved("Pagamento salvo");
  });

  return (
    <PanelForm
      onSubmit={submit}
      isDirty={isDirty}
      isSaving={isSubmitting}
      // Nenhuma forma ligada vem no campo `card`, que não tem onde mostrar.
      error={errors.card?.message ?? error}
      onDiscard={() => {
        setError(null);
        discard();
      }}
    >
      <FormCard title="Como o cliente paga">
        {METHODS.map(({ name, label, hint }) => (
          <Controller
            key={name}
            control={control}
            name={name}
            render={({ field }) => (
              <Switch
                label={label}
                hint={hint}
                checked={field.value}
                onCheckedChange={(checked) => {
                  setError(null);
                  clearErrors("card");
                  field.onChange(checked);
                }}
              />
            )}
          />
        ))}
      </FormCard>

      <FormCard
        title="Sua chave Pix"
        description={
          values.pix
            ? "É para onde vai o dinheiro dos pedidos."
            : "A chave só é usada com o Pix ligado."
        }
      >
        <Controller
          control={control}
          name="pixKeyType"
          render={({ field }) => (
            <SelectField
              ref={field.ref}
              label="Tipo da chave"
              options={KEY_OPTIONS}
              value={field.value || null}
              onValueChange={(type) => {
                // A chave digitada fica; só o erro dela sai.
                clearErrors(["pixKey", "pixKeyType"]);
                field.onChange(type);
              }}
              onBlur={field.onBlur}
              error={errors.pixKeyType?.message}
            />
          )}
        />
        {key && (
          <Field
            label="Chave Pix"
            hint={key.hint}
            type={key.type}
            inputMode={key.inputMode}
            placeholder={key.placeholder}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            error={errors.pixKey?.message}
            {...register("pixKey")}
          />
        )}
        <Field
          label="Nome de quem recebe"
          hint={`Como está no banco, com até ${PIX_NAME_MAX} letras. Pode abreviar.`}
          autoComplete="off"
          maxLength={PIX_NAME_MAX}
          error={errors.pixName?.message}
          {...register("pixName")}
        />
        <Field
          label="Cidade"
          hint={`Com até ${PIX_CITY_MAX} letras. Pode abreviar.`}
          autoComplete="off"
          maxLength={PIX_CITY_MAX}
          error={errors.pixCity?.message}
          {...register("pixCity")}
        />
      </FormCard>

      {code && (
        <FormCard
          title="Teste no seu banco"
          description="Cole este código de R$ 0,01 no aplicativo do banco e confira o nome de quem recebe. Nem precisa concluir."
        >
          {isDirty && (
            <p className="text-sm font-semibold">
              Falta salvar: a loja só usa estes dados depois de salvos.
            </p>
          )}
          <CopyCode key={code} code={code} />
        </FormCard>
      )}
    </PanelForm>
  );
}
