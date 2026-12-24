"use client";

import type { FormEvent } from "react";
import {
  Controller,
  useWatch,
  type UseFormReturn,
} from "react-hook-form";
import { FormCard } from "@/components/admin/form";
import { PhotoField } from "@/components/admin/photo-field";
import { SceneField } from "@/components/admin/scene-field";
import { Field } from "@/components/ui/field";
import { MoneyField } from "@/components/ui/money-field";
import { SelectField } from "@/components/ui/select-field";
import { Switch } from "@/components/ui/switch";
import { TextAreaField } from "@/components/ui/textarea-field";
import { useMinute } from "@/hooks/use-minute";
import { toLocalInput } from "@/lib/calculations/local-time";
import { promoSummary } from "@/lib/panel/products";
import { sendPhotoTo } from "@/lib/photos/send-photo";
import { sceneIds } from "@/lib/scenes/scenes";
import { PHOTO_MISSING } from "@/lib/validations/photo";
import {
  PRODUCT_BADGE_MAX,
  PRODUCT_DESCRIPTION_MAX,
  PRODUCT_NAME_MAX,
  type ProductForm,
} from "@/lib/validations/product";
import type { PanelCategory } from "@/types/panel";

/* Os blocos que o editor de produto e o de combo têm em comum. */

/**
 * O que a tela segura: o cadastro novo ainda não tem preço, e a chave da
 * promoção existe antes de o preço promocional ser escrito.
 */
export type MenuDraft = Omit<ProductForm, "priceCents" | "groupIds"> & {
  priceCents: number | null;
  hasPromo: boolean;
};

/** Os blocos só leem os campos comuns: quem usa converte o formulário dele. */
export type MenuForm = UseFormReturn<MenuDraft>;

export const EMPTY_MENU: MenuDraft = {
  name: "",
  description: "",
  categoryId: "",
  photo: null,
  priceCents: null,
  hasPromo: false,
  promoPriceCents: null,
  promoStartsAt: "",
  promoEndsAt: "",
  badge: "",
  sceneId: null,
  isActive: true,
  isAvailable: true,
  isFeatured: false,
  isBestSeller: false,
};

/** Os campos comuns que têm lugar para o erro do servidor. */
export const MENU_FIELDS = [
  "name",
  "description",
  "categoryId",
  "photo",
  "sceneId",
  "priceCents",
  "promoPriceCents",
  "promoStartsAt",
  "promoEndsAt",
  "badge",
] as const;

/** O campo que não está na tela não mostra erro: ele vai para o pé. */
export const isOffScreen = (
  field: string,
  values: Pick<ProductForm, "sceneId" | "promoPriceCents">,
) =>
  (field === "sceneId" && values.sceneId === null) ||
  (field.startsWith("promo") && values.promoPriceCents === null);

export const PROMO_MISSING =
  "Escreva o preço promocional ou desligue a promoção";

const DATE_INCOMPLETE = "Preencha o dia e a hora, ou apague os dois.";

/** Data pela metade chega vazia: sem isto, a promoção ficaria sem fim. */
export function refuseHalfDate(
  event: FormEvent<HTMLFormElement>,
  form: MenuForm,
): boolean {
  const half = Array.from(
    event.currentTarget.querySelectorAll<HTMLInputElement>(
      'input[type="datetime-local"]',
    ),
  ).find((input) => input.validity.badInput);
  if (!half) return false;
  form.setError(half.name as "promoStartsAt" | "promoEndsAt", {
    message: DATE_INCOMPLETE,
  });
  half.focus();
  return true;
}

/** Nome, descrição, categoria, foto e visual. */
export function IdentityCard({
  form,
  categories,
  title,
  nameHint,
  descriptionHint,
  noun,
  onBusyChange,
}: {
  form: MenuForm;
  categories: PanelCategory[];
  title: string;
  nameHint: string;
  descriptionHint: string;
  noun: "produto" | "combo";
  /** Enquanto a foto está sendo enviada. */
  onBusyChange: (isBusy: boolean) => void;
}) {
  const { register, control } = form;
  const { errors } = form.formState;
  const categoryId = useWatch({ control, name: "categoryId" });
  const sceneId = useWatch({ control, name: "sceneId" });
  const categoryScene =
    categories.find((category) => category.id === categoryId)?.sceneId ??
    sceneIds[0];

  return (
    <FormCard title={title}>
      <Field
        label="Nome"
        hint={nameHint}
        maxLength={PRODUCT_NAME_MAX}
        autoComplete="off"
        error={errors.name?.message}
        {...register("name")}
      />
      <TextAreaField
        label="Descrição"
        hint={descriptionHint}
        maxLength={PRODUCT_DESCRIPTION_MAX}
        error={errors.description?.message}
        {...register("description")}
      />
      <Controller
        control={control}
        name="categoryId"
        render={({ field }) => (
          <SelectField
            ref={field.ref}
            label="Categoria"
            options={categories.map((category) => ({
              value: category.id,
              label: category.name,
              hint: category.isActive ? undefined : "Categoria escondida",
            }))}
            value={field.value || null}
            onValueChange={field.onChange}
            onBlur={field.onBlur}
            error={errors.categoryId?.message}
          />
        )}
      />
      <Controller
        control={control}
        name="photo"
        render={({ field }) => (
          <PhotoField
            ref={field.ref}
            label="Foto"
            hint="Sem foto, aparece o tacho com as cores do visual."
            error={errors.photo && (errors.photo.message ?? PHOTO_MISSING)}
            value={field.value}
            onChange={field.onChange}
            upload={sendPhotoTo("produtos")}
            onBusyChange={onBusyChange}
          />
        )}
      />
      <Controller
        control={control}
        name="sceneId"
        render={({ field }) => (
          <Switch
            label="O mesmo visual da categoria"
            hint={`As cores que o ${noun} usa na loja.`}
            checked={field.value === null}
            onCheckedChange={(isSame) =>
              field.onChange(isSame ? null : categoryScene)
            }
          />
        )}
      />
      {sceneId !== null && (
        <Controller
          control={control}
          name="sceneId"
          render={({ field }) => (
            <SceneField
              ref={field.ref}
              label="Visual"
              value={field.value ?? categoryScene}
              onValueChange={field.onChange}
              onBlur={field.onBlur}
              error={errors.sceneId?.message}
            />
          )}
        />
      )}
    </FormCard>
  );
}

/** Preço e promoção. `children` é o que vem logo abaixo do preço. */
export function PriceCard({
  form,
  timeZone,
  children,
}: {
  form: MenuForm;
  timeZone: string;
  children?: React.ReactNode;
}) {
  const { register, control, setValue } = form;
  const { errors } = form.formState;
  const [hasPromo, starts, ends] = useWatch({
    control,
    name: ["hasPromo", "promoStartsAt", "promoEndsAt"],
  });
  const now = useMinute();
  const summary =
    now && promoSummary(starts, ends, toLocalInput(now.toISOString(), timeZone));

  function togglePromo(isOn: boolean) {
    const dirty = { shouldDirty: true };
    setValue("hasPromo", isOn, dirty);
    if (isOn) return;
    setValue("promoPriceCents", null, dirty);
    setValue("promoStartsAt", "", dirty);
    setValue("promoEndsAt", "", dirty);
  }

  return (
    <FormCard title="Preço">
      <Controller
        control={control}
        name="priceCents"
        render={({ field }) => (
          <MoneyField
            ref={field.ref}
            name={field.name}
            label="Preço"
            value={field.value}
            onValueChange={field.onChange}
            onBlur={field.onBlur}
            error={errors.priceCents?.message}
          />
        )}
      />
      {children}
      <Switch
        label="Em promoção"
        checked={hasPromo}
        onCheckedChange={togglePromo}
      />
      {hasPromo && (
        <>
          <Controller
            control={control}
            name="promoPriceCents"
            render={({ field }) => (
              <MoneyField
                ref={field.ref}
                name={field.name}
                label="Preço promocional"
                value={field.value}
                onValueChange={field.onChange}
                onBlur={field.onBlur}
                error={errors.promoPriceCents?.message}
              />
            )}
          />
          <Field
            label="Começa em (opcional)"
            type="datetime-local"
            hint="No horário do restaurante. Vazio, começa agora."
            error={errors.promoStartsAt?.message}
            {...register("promoStartsAt")}
          />
          <Field
            label="Termina em (opcional)"
            type="datetime-local"
            hint="No horário do restaurante. Vazio, não acaba sozinha."
            error={errors.promoEndsAt?.message}
            {...register("promoEndsAt")}
          />
          <p role="status" className="font-semibold text-pretty">
            {summary}
          </p>
        </>
      )}
    </FormCard>
  );
}

export function HighlightsCard({ form }: { form: MenuForm }) {
  const { register, control } = form;
  const { errors } = form.formState;

  return (
    <FormCard title="Etiqueta e destaques">
      <Field
        label="Etiqueta"
        hint="Como Novo, Vegetariano ou Da casa."
        maxLength={PRODUCT_BADGE_MAX}
        autoComplete="off"
        error={errors.badge?.message}
        {...register("badge")}
      />
      <Controller
        control={control}
        name="isBestSeller"
        render={({ field }) => (
          <Switch
            label="Mais vendido"
            hint="Aparece em “Mais pedidos”, na página inicial da loja."
            checked={field.value}
            onCheckedChange={field.onChange}
          />
        )}
      />
      <Controller
        control={control}
        name="isFeatured"
        render={({ field }) => (
          <Switch
            label="Destaque"
            hint="Aparece em “Para sair do de sempre”, na página inicial da loja."
            checked={field.value}
            onCheckedChange={field.onChange}
          />
        )}
      />
    </FormCard>
  );
}

export function MenuCard({
  form,
  noun,
}: {
  form: MenuForm;
  noun: "produto" | "combo";
}) {
  const { control } = form;

  return (
    <FormCard title="No cardápio">
      <Controller
        control={control}
        name="isActive"
        render={({ field }) => (
          <Switch
            label="Aparece no cardápio"
            hint={`Desligada, os clientes não veem o ${noun}.`}
            checked={field.value}
            onCheckedChange={field.onChange}
          />
        )}
      />
      <Controller
        control={control}
        name="isAvailable"
        render={({ field }) => (
          <Switch
            label="Esgotado hoje"
            hint="Só volta quando você desligar: não volta sozinho no dia seguinte."
            checked={!field.value}
            onCheckedChange={(isSoldOut) => field.onChange(!isSoldOut)}
          />
        )}
      />
    </FormCard>
  );
}
