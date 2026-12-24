"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, Copy, Trash2 } from "lucide-react";
import Link from "next/link";
import { notFound, useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { Controller, useForm, useWatch, type Resolver } from "react-hook-form";
import { FormCard, PanelForm } from "@/components/admin/form";
import { leaveGuard } from "@/components/admin/leave-guard";
import { PhotoField } from "@/components/admin/photo-field";
import { SceneField } from "@/components/admin/scene-field";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Field } from "@/components/ui/field";
import { MoneyField } from "@/components/ui/money-field";
import { notify } from "@/components/ui/notices";
import { SelectField } from "@/components/ui/select-field";
import { Switch } from "@/components/ui/switch";
import { TextAreaField } from "@/components/ui/textarea-field";
import { useCloseOnHide } from "@/components/ui/use-close-on-hide";
import wrap from "@/components/ui/wrap.module.css";
import {
  createProduct,
  deleteProduct,
  duplicateProduct,
  updateProduct,
} from "@/app/admin/(painel)/produtos/actions";
import { useMinute } from "@/hooks/use-minute";
import { toLocalInput } from "@/lib/calculations/local-time";
import { viewPrice } from "@/lib/catalog/price-view";
import {
  inComboText,
  previewProduct,
  productFormOf,
  productSlidesGoneText,
  promoSummary,
} from "@/lib/panel/products";
import { trySave } from "@/lib/panel/save";
import { sendPhotoTo } from "@/lib/photos/send-photo";
import { sceneIds } from "@/lib/scenes/scenes";
import { PHOTO_MISSING } from "@/lib/validations/photo";
import {
  PRODUCT_BADGE_MAX,
  PRODUCT_DESCRIPTION_MAX,
  PRODUCT_NAME_MAX,
  productSchema,
  type ProductForm,
} from "@/lib/validations/product";
import type {
  PanelCategory,
  PanelOptionGroup,
  PanelProduct,
} from "@/types/panel";
import { GroupDialog, type GroupTarget } from "./group-dialog";
import { GroupPicker } from "./group-picker";
import { OptionsCard } from "./options-card";
import { ProductPreview } from "./product-preview";

const LIST = "/admin/produtos";

/**
 * O que a tela segura: o produto novo ainda não tem preço, e a chave da
 * promoção existe antes de o preço promocional ser escrito.
 */
type Draft = Omit<ProductForm, "priceCents"> & {
  priceCents: number | null;
  hasPromo: boolean;
};

const draftOf = (form: ProductForm): Draft => ({
  ...form,
  hasPromo: form.promoPriceCents !== null,
});

const EMPTY: Draft = {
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
  groupIds: [],
};

/** Onde há lugar para o erro do servidor; o resto vai para o pé. */
const ON_SCREEN = [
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
  "groupIds",
] as const;

const DATE_INCOMPLETE = "Preencha o dia e a hora, ou apague os dois.";

type Props = {
  /** Sem `product` é um novo; `null` é um endereço que não existe. */
  product?: PanelProduct | null;
  categories: PanelCategory[];
  optionGroups: PanelOptionGroup[];
  timeZone: string;
  /** Acabou de ser duplicado. */
  isCopy?: boolean;
};

export function ProductEditor({
  product,
  categories,
  optionGroups,
  timeZone,
  isCopy,
}: Props) {
  const router = useRouter();
  const [isDone, setIsDone] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [isWaiting, setIsWaiting] = useState(false);
  const [isAsking, setIsAsking] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const wasCreated = useRef(false);
  const [isDuplicating, setIsDuplicating] = useState(false);
  const [editing, setEditing] = useState<GroupTarget | null>(null);
  const [isPicking, setIsPicking] = useState(false);

  // Apagar atualiza a página antes de a tela sair: o último conhecido segura.
  const [known, setKnown] = useState(product);
  if (product && product !== known) setKnown(product);
  const shown = product === null && isDeleting ? known : product;

  const saved = shown ? draftOf(productFormOf(shown, timeZone)) : undefined;
  const {
    register,
    control,
    handleSubmit,
    reset,
    getValues,
    setValue,
    setError,
    formState,
  } = useForm<Draft, unknown, ProductForm>({
      // O preço vazio (null) é recusado pelo schema, com o texto dele.
      resolver: zodResolver(productSchema) as unknown as Resolver<
        Draft,
        unknown,
        ProductForm
      >,
      defaultValues: saved ?? EMPTY,
      // A tela guardada pelo Next reaparece com o que está salvo agora, sem
      // passar por cima do que foi digitado e ainda não foi salvo.
      values: saved,
      resetOptions: { keepDirtyValues: true },
  });
  const { errors, isDirty, isSubmitting } = formState;
  const categoryId = useWatch({ control, name: "categoryId" });
  const sceneId = useWatch({ control, name: "sceneId" });
  const [hasPromo, starts, ends] = useWatch({
    control,
    name: ["hasPromo", "promoStartsAt", "promoEndsAt"],
  });
  const groupIds = useWatch({ control, name: "groupIds" });
  const now = useMinute();
  const summary =
    now && promoSummary(starts, ends, toLocalInput(now.toISOString(), timeZone));
  const categoryScene =
    categories.find((category) => category.id === categoryId)?.sceneId ??
    sceneIds[0];
  const draft = useWatch({ control }) as Draft;
  const preview = previewProduct(draft, {
    categories,
    groups: optionGroups,
    nowLocal: now && toLocalInput(now.toISOString(), timeZone),
  });
  // O que se paga agora: com a promoção valendo, é dela que o tamanho soma.
  const basePriceCents = viewPrice(preview).cents || null;
  const linkGroup = (id: string) =>
    setValue("groupIds", [...getValues("groupIds"), id], { shouldDirty: true });
  /** O `reset` herda o `resetOptions`: para descartar, é preciso desligar. */
  const resetAll = (values?: Draft) =>
    reset(values, { keepDirtyValues: false });

  useCloseOnHide(() => {
    setIsDone(false);
    setFormError(null);
    setIsWaiting(false);
    setIsDuplicating(false);
    // "Novo" abre vazio da próxima vez.
    if (wasCreated.current) {
      wasCreated.current = false;
      resetAll(EMPTY);
    }
  });

  if (shown === null) notFound();

  async function send(values: ProductForm) {
    setFormError(null);
    setIsWaiting(false);
    if (isSending) return setIsWaiting(true);
    if (getValues("hasPromo") && values.promoPriceCents === null) {
      setError(
        "promoPriceCents",
        { message: "Escreva o preço promocional ou desligue a promoção" },
        { shouldFocus: true },
      );
      return;
    }
    const result = await trySave<keyof ProductForm, unknown>(() =>
      shown ? updateProduct(shown.id, values) : createProduct(values),
    );
    if (!result.ok) {
      const field = ON_SCREEN.find((name) => name === result.field);
      // Campo que não está na tela não mostra erro: ele vai para o pé.
      const isHidden =
        (field === "sceneId" && values.sceneId === null) ||
        (field?.startsWith("promo") && values.promoPriceCents === null);
      if (field && !isHidden) {
        setError(field, { message: result.error }, { shouldFocus: true });
      } else {
        setFormError(result.error);
      }
      return;
    }
    setIsDone(true);
    wasCreated.current = !shown;
    // Antes de sair: sem isso, a tela guardada voltaria aos valores antigos.
    resetAll(draftOf(values));
    notify.saved(shown ? "Produto salvo" : "Produto criado");
    leaveGuard.leaveSaved(() => router.push(LIST));
  }

  // Montado no envio, e não no desenho: `send` mexe num ref.
  function save(event: FormEvent<HTMLFormElement>) {
    // Data pela metade chega vazia: sem isto, a promoção ficaria sem fim.
    const half = Array.from(
      event.currentTarget.querySelectorAll<HTMLInputElement>(
        'input[type="datetime-local"]',
      ),
    ).find((input) => input.validity.badInput);
    if (half) {
      setError(half.name as "promoStartsAt" | "promoEndsAt", {
        message: DATE_INCOMPLETE,
      });
      half.focus();
      return;
    }
    handleSubmit(send)(event);
  }

  function togglePromo(isOn: boolean) {
    const dirty = { shouldDirty: true };
    setValue("hasPromo", isOn, dirty);
    if (isOn) return;
    setValue("promoPriceCents", null, dirty);
    setValue("promoStartsAt", "", dirty);
    setValue("promoEndsAt", "", dirty);
  }

  async function remove(id: string) {
    setIsDeleting(true);
    setDeleteError(null);
    const result = await trySave(() => deleteProduct(id));
    if (!result.ok) {
      setIsDeleting(false);
      setDeleteError(result.error);
      return;
    }
    setIsAsking(false);
    resetAll();
    notify.saved("Produto apagado");
    // No lugar desta: o voltar não leva a um produto que não existe.
    leaveGuard.leaveSaved(() => router.replace(LIST));
  }

  async function duplicate(id: string) {
    // Com foto a caminho também há mudança.
    if (isDirty || isSending || isDuplicating) return;
    setIsDuplicating(true);
    setFormError(null);
    const result = await trySave<never, { id: string }>(() =>
      duplicateProduct(id),
    );
    if (!result.ok) {
      setIsDuplicating(false);
      setFormError(result.error);
      return;
    }
    notify.saved("Cópia criada");
    leaveGuard.leaveSaved(() =>
      router.push(`${LIST}/${result.data.id}?copia=1`),
    );
  }

  const slidesGone = shown && productSlidesGoneText(shown.slideCount);

  return (
    <>
      <PanelForm
        onSubmit={save}
        isDirty={isDirty}
        isSaving={isSubmitting || isDone}
        error={isWaiting ? "Espere a foto terminar de enviar." : formError}
        saveLabel={shown ? "Salvar" : "Criar produto"}
        onDiscard={() => {
          setFormError(null);
          setIsWaiting(false);
          resetAll();
        }}
      >
        <BackToProducts />

        {isCopy && shown && !shown.isActive && (
          <p className="rounded-lg border border-input p-3 font-semibold text-pretty">
            Esta é a cópia, e ela está escondida: os clientes só a veem quando
            você ligar “Aparece no cardápio” e salvar.
          </p>
        )}

        <FormCard title="O produto">
          <Field
            label="Nome"
            hint="Como X-Salada ou Suco de laranja."
            maxLength={PRODUCT_NAME_MAX}
            autoComplete="off"
            error={errors.name?.message}
            {...register("name")}
          />
          <TextAreaField
            label="Descrição"
            hint="O que vem no prato. Aparece no cardápio."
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
                onBusyChange={setIsSending}
              />
            )}
          />
          <Controller
            control={control}
            name="sceneId"
            render={({ field }) => (
              <Switch
                label="O mesmo visual da categoria"
                hint="As cores que o produto usa na loja."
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

        <Controller
          control={control}
          name="groupIds"
          render={({ field }) => (
            <OptionsCard
              ref={field.ref}
              groups={optionGroups}
              value={field.value}
              onChange={field.onChange}
              productId={shown?.id}
              isUnsaved={
                field.value.join() !== (shown?.groupIds ?? []).join()
              }
              error={errors.groupIds?.message}
              onCreate={(kind) => setEditing({ kind })}
              onEdit={(group) => setEditing({ group })}
              onPick={() => setIsPicking(true)}
            />
          )}
        />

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

        <FormCard title="No cardápio">
          <Controller
            control={control}
            name="isActive"
            render={({ field }) => (
              <Switch
                label="Aparece no cardápio"
                hint="Desligada, os clientes não veem o produto."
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

        <ProductPreview product={preview} isHidden={!draft.isActive} />

        {shown && (
          <FormCard title="Duplicar ou apagar">
            <div>
              <Button
                variant="outline"
                size="lg"
                className={`${wrap.button} aria-disabled:opacity-50`}
                aria-disabled={
                  isDirty || isSending || isDuplicating || undefined
                }
                onClick={() => duplicate(shown.id)}
              >
                <Copy strokeWidth={1.75} aria-hidden="true" />
                {isDuplicating ? "Duplicando…" : "Duplicar produto"}
              </Button>
              <p className="mt-1.5 text-sm text-pretty text-muted-foreground">
                {isDirty || isSending
                  ? "Salve ou descarte as mudanças antes de duplicar."
                  : "A cópia nasce escondida, para você ajustar antes."}
              </p>
            </div>
            {shown.comboNames.length > 0 ? (
              <p className="text-pretty wrap-anywhere">
                {inComboText(shown.comboNames)}
              </p>
            ) : (
              <Button
                variant="ghost"
                size="lg"
                className={`${wrap.button} w-fit text-destructive`}
                onClick={() => {
                  setDeleteError(null);
                  setIsAsking(true);
                }}
              >
                <Trash2 strokeWidth={1.75} aria-hidden="true" />
                Apagar produto
              </Button>
            )}
          </FormCard>
        )}
      </PanelForm>

      {/* Fora do formulário do produto: o envio de um não dispara o outro. */}
      {editing && (
        <GroupDialog
          target={editing}
          productId={shown?.id}
          basePriceCents={basePriceCents}
          onClose={() => setEditing(null)}
          onCreated={linkGroup}
        />
      )}
      {isPicking && (
        <GroupPicker
          groups={optionGroups.filter(({ id }) => !groupIds.includes(id))}
          onPick={(id) => {
            linkGroup(id);
            setIsPicking(false);
          }}
          onClose={() => setIsPicking(false)}
        />
      )}

      {shown && (
        <ConfirmDialog
          open={isAsking}
          onOpenChange={setIsAsking}
          title={`Apagar o produto ${shown.name}?`}
          cancelLabel="Manter produto"
          confirmLabel="Apagar produto"
          busyLabel="Apagando…"
          isDestructive
          isBusy={isDeleting}
          error={deleteError}
          onConfirm={() => remove(shown.id)}
        >
          <p>Ele some do cardápio. Os pedidos antigos não mudam.</p>
          {slidesGone && <p>{slidesGone}</p>}
        </ConfirmDialog>
      )}
    </>
  );
}

export function BackToProducts() {
  return (
    <Link
      href={LIST}
      className="-mb-2 inline-flex min-h-11 w-fit items-center gap-2 rounded-md font-semibold underline underline-offset-4 focus-visible:outline-2"
    >
      <ArrowLeft className="size-5" strokeWidth={1.75} aria-hidden="true" />
      Voltar aos produtos
    </Link>
  );
}
