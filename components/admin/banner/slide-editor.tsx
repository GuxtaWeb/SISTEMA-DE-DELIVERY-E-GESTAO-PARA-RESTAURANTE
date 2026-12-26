"use client";

import { ArrowLeft, Search, Trash2 } from "lucide-react";
import Link from "next/link";
import { notFound, useRouter } from "next/navigation";
import { useId, useRef, useState, type FormEvent } from "react";
import { Controller, useWatch } from "react-hook-form";
import type { z } from "zod";
import { FormCard, PanelForm } from "@/components/admin/form";
import { leaveGuard } from "@/components/admin/leave-guard";
import { MenuPicker } from "@/components/admin/menu-picker";
import { PhotoField } from "@/components/admin/photo-field";
import { SceneField } from "@/components/admin/scene-field";
import { useSavedForm } from "@/components/admin/use-saved-form";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Field } from "@/components/ui/field";
import { notify } from "@/components/ui/notices";
import { SelectField } from "@/components/ui/select-field";
import { Switch } from "@/components/ui/switch";
import { TextAreaField } from "@/components/ui/textarea-field";
import { useCloseOnHide } from "@/components/ui/use-close-on-hide";
import wrap from "@/components/ui/wrap.module.css";
import {
  createSlide,
  deleteSlide,
  updateSlide,
} from "@/app/admin/(painel)/promocoes/slide-actions";
import { useMinute } from "@/hooks/use-minute";
import { formatBRL } from "@/lib/calculations/money";
import { viewPrice } from "@/lib/catalog/price-view";
import { toStoreProduct } from "@/lib/panel/combos";
import { NO_ANSWER_NEW, trySave } from "@/lib/panel/save";
import {
  draftSlide,
  findById,
  previewSlide,
  slideFormOf,
  slideStatus,
} from "@/lib/panel/slides";
import { sendPhotoTo } from "@/lib/photos/send-photo";
import { PHOTO_MISSING } from "@/lib/validations/photo";
import {
  SLIDE_BUTTON_MAX,
  SLIDE_DESCRIPTION_MAX,
  SLIDE_EYEBROW_MAX,
  SLIDE_LINE_MAX,
  slideSchema,
  type SlideForm,
} from "@/lib/validations/slide";
import type { PanelCategory, PanelProduct, PanelSlide } from "@/types/panel";
import { IngredientsField } from "./ingredients-field";
import { SlidePreview } from "./slide-preview";

const LIST = "/admin/promocoes/banner";

const EMPTY: SlideForm = {
  target: "product",
  productId: "",
  categoryId: "",
  eyebrow: "",
  line1: "",
  line2: "",
  description: "",
  sceneId: "brasa",
  photo: null,
  primaryLabel: "",
  secondaryLabel: "",
  ingredients: [],
  isActive: true,
};

/** Os campos que têm lugar para o erro do servidor. */
const ON_SCREEN = [
  "productId",
  "categoryId",
  "eyebrow",
  "line1",
  "line2",
  "description",
  "photo",
  "primaryLabel",
  "secondaryLabel",
  "ingredients",
] as const;

const schema = slideSchema as z.ZodType<unknown, SlideForm>;

type Props = {
  /** Sem `slide` é um novo; `null` é um endereço que não existe. */
  slide?: PanelSlide | null;
  /** Todos, para reaproveitar fotos de ingredientes. */
  slides: PanelSlide[];
  products: PanelProduct[];
  categories: PanelCategory[];
};

export function SlideEditor({ slide, slides, products, categories }: Props) {
  const router = useRouter();
  const destinationError = useId();
  const [isDone, setIsDone] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSendingPhoto, setIsSendingPhoto] = useState(false);
  const [isSendingPiece, setIsSendingPiece] = useState(false);
  const [isWaiting, setIsWaiting] = useState(false);
  const [isAsking, setIsAsking] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isPicking, setIsPicking] = useState(false);
  const wasCreated = useRef(false);

  // Apagar atualiza a página antes de a tela sair: o último conhecido segura.
  const [known, setKnown] = useState(slide);
  if (slide && slide !== known) setKnown(slide);
  const shown = slide === null && isDeleting ? known : slide;

  const form = useSavedForm<SlideForm>(
    schema,
    shown ? slideFormOf(shown) : undefined,
    EMPTY,
  );
  const {
    register,
    control,
    handleSubmit,
    getValues,
    setValue,
    setError,
    discard,
  } = form;
  const { errors, isDirty, isSubmitting } = form.formState;

  const now = useMinute();
  const draft = useWatch({ control }) as SlideForm;
  const isProduct = draft.target === "product";
  const product = isProduct
    ? findById(products, draft.productId)
    : undefined;
  const hasDestination = isProduct ? !!product : !!draft.categoryId;
  // O mesmo aviso da lista, sobre o que está na tela.
  const notes =
    now && hasDestination
      ? slideStatus(draftSlide(draft), { products, categories, now }).notes
      : [];
  const preview = previewSlide(draft, {
    products,
    particles: shown?.particles ?? [],
  });
  const library = [
    ...new Map(
      slides
        .flatMap(({ ingredients }) => ingredients)
        .map(({ photo, scale, rotation }) => [
          photo.path,
          { ...photo, scale, rotation },
        ]),
    ).values(),
  ];
  const priceOf = (item: PanelProduct) =>
    formatBRL(viewPrice(toStoreProduct(item, categories, now)).cents);
  const categoryOptions = categories.map((category) => ({
    value: category.id,
    label: category.name,
    hint: category.isActive ? undefined : "Categoria escondida",
  }));
  const hasSecond = !!(draft.categoryId || draft.secondaryLabel);

  useCloseOnHide(() => {
    setIsDone(false);
    setFormError(null);
    setIsWaiting(false);
    setIsPicking(false);
    // "Novo" abre vazio da próxima vez.
    if (wasCreated.current) {
      wasCreated.current = false;
      discard(EMPTY);
    }
  });

  if (shown === null) notFound();

  async function send(values: SlideForm) {
    setFormError(null);
    setIsWaiting(false);
    if (isSendingPhoto || isSendingPiece) return setIsWaiting(true);
    const result = await trySave<keyof SlideForm, unknown>(
      () => (shown ? updateSlide(shown.id, values) : createSlide(values)),
      shown ? undefined : NO_ANSWER_NEW,
    );
    if (!result.ok) {
      const field = ON_SCREEN.find((name) => name === result.field);
      if (field) {
        setError(field, { message: result.error }, { shouldFocus: true });
      } else {
        setFormError(result.error);
      }
      return;
    }
    setIsDone(true);
    wasCreated.current = !shown;
    // Antes de sair: sem isso, a tela guardada voltaria aos valores antigos.
    discard(values);
    notify.saved(shown ? "Slide salvo" : "Slide criado");
    leaveGuard.leaveSaved(() => router.push(LIST));
  }

  // Montado no envio, e não no desenho: `send` mexe num ref.
  const save = (event: FormEvent<HTMLFormElement>) => handleSubmit(send)(event);

  async function remove(id: string) {
    setIsDeleting(true);
    setDeleteError(null);
    const result = await trySave(() => deleteSlide(id));
    if (!result.ok) {
      setIsDeleting(false);
      setDeleteError(result.error);
      return;
    }
    setIsAsking(false);
    discard();
    notify.saved("Slide apagado");
    leaveGuard.leaveSaved(() => router.replace(LIST));
  }

  return (
    <>
      <PanelForm
        onSubmit={save}
        isDirty={isDirty}
        isSaving={isSubmitting || isDone}
        error={isWaiting ? "Espere a foto terminar de enviar." : formError}
        listHref={LIST}
        saveLabel={shown ? "Salvar" : "Criar slide"}
        onDiscard={() => {
          setFormError(null);
          setIsWaiting(false);
          discard();
        }}
      >
        <Link
          href={LIST}
          className="-mb-2 inline-flex min-h-11 w-fit items-center gap-2 rounded-md font-semibold underline underline-offset-4 focus-visible:outline-2"
        >
          <ArrowLeft
            className="size-5"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          Voltar ao banner
        </Link>

        <FormCard title="Para onde leva">
          <fieldset>
            <legend className="sr-only">Tipo de destino</legend>
            {(
              [
                ["product", "Um produto ou combo"],
                ["category", "Uma categoria"],
              ] as const
            ).map(([value, label]) => (
              <label
                key={value}
                className="flex min-h-11 cursor-pointer items-center gap-3 font-semibold"
              >
                <input
                  type="radio"
                  value={value}
                  className="size-5 shrink-0 accent-primary"
                  {...register("target")}
                />
                {label}
              </label>
            ))}
          </fieldset>

          {isProduct ? (
            <Controller
              control={control}
              name="productId"
              render={({ field }) => (
                <div>
                  <p className="font-semibold wrap-anywhere">
                    {product?.name ?? "Nenhum produto escolhido"}
                  </p>
                  <Button
                    ref={field.ref}
                    variant="outline"
                    size="lg"
                    className={`${wrap.button} mt-1.5`}
                    aria-describedby={destinationError}
                    onClick={() => setIsPicking(true)}
                  >
                    <Search strokeWidth={1.75} aria-hidden="true" />
                    {product ? "Trocar produto" : "Escolher produto ou combo"}
                  </Button>
                  <p
                    id={destinationError}
                    role="alert"
                    className="mt-1 text-sm font-semibold text-destructive"
                  >
                    {errors.productId?.message}
                  </p>
                </div>
              )}
            />
          ) : (
            <Controller
              control={control}
              name="categoryId"
              render={({ field }) => (
                <SelectField
                  ref={field.ref}
                  label="Categoria"
                  options={categoryOptions}
                  value={field.value || null}
                  onValueChange={field.onChange}
                  onBlur={field.onBlur}
                  error={errors.categoryId?.message}
                />
              )}
            />
          )}

          {notes.length > 0 && (
            <ul
              role="status"
              className="flex flex-col gap-1 rounded-lg border border-input p-3 text-sm font-semibold text-pretty wrap-anywhere"
            >
              {notes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          )}

          <Field
            label="Texto do botão"
            hint="Como Pedir agora ou Ver os doces."
            maxLength={SLIDE_BUTTON_MAX}
            autoComplete="off"
            error={errors.primaryLabel?.message}
            {...register("primaryLabel")}
          />

          {isProduct && (
            <>
              <Controller
                control={control}
                name="categoryId"
                render={({ field }) => (
                  <SelectField
                    ref={field.ref}
                    label="Segundo botão (opcional): categoria"
                    options={[
                      { value: "none", label: "Sem segundo botão" },
                      ...categoryOptions,
                    ]}
                    value={field.value || "none"}
                    onValueChange={(value) => {
                      const isNone = value === "none";
                      field.onChange(isNone ? "" : value);
                      if (isNone) {
                        setValue("secondaryLabel", "", { shouldDirty: true });
                      }
                    }}
                    onBlur={field.onBlur}
                    error={errors.categoryId?.message}
                  />
                )}
              />
              {hasSecond && (
                <Field
                  label="Texto do segundo botão"
                  hint="Como Ver lanches."
                  maxLength={SLIDE_BUTTON_MAX}
                  autoComplete="off"
                  error={errors.secondaryLabel?.message}
                  {...register("secondaryLabel")}
                />
              )}
            </>
          )}
        </FormCard>

        <FormCard title="Textos">
          <Field
            label="Etiqueta"
            hint="A linha pequena acima do título, como Da casa."
            maxLength={SLIDE_EYEBROW_MAX}
            autoComplete="off"
            error={errors.eyebrow?.message}
            {...register("eyebrow")}
          />
          <Field
            label="Título"
            hint={`Até ${SLIDE_LINE_MAX} letras por linha.`}
            maxLength={SLIDE_LINE_MAX}
            autoComplete="off"
            error={errors.line1?.message}
            {...register("line1")}
          />
          <Field
            label="Segunda linha do título (opcional)"
            maxLength={SLIDE_LINE_MAX}
            autoComplete="off"
            error={errors.line2?.message}
            {...register("line2")}
          />
          <TextAreaField
            label="Descrição"
            hint="Uma ou duas frases curtas."
            maxLength={SLIDE_DESCRIPTION_MAX}
            error={errors.description?.message}
            {...register("description")}
          />
        </FormCard>

        <FormCard title="Visual e foto">
          <Controller
            control={control}
            name="sceneId"
            render={({ field }) => (
              <SceneField
                ref={field.ref}
                label="Visual"
                value={field.value}
                onValueChange={field.onChange}
                onBlur={field.onBlur}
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
                hint={`${
                  product?.photo
                    ? `Sem foto aqui, vale a foto de ${product.name}.`
                    : "Obrigatória: este destino não tem foto para usar."
                } Foto recortada, com fundo transparente, fica melhor; a comum também funciona e vira um cartão.`}
                error={errors.photo && (errors.photo.message ?? PHOTO_MISSING)}
                value={field.value}
                onChange={field.onChange}
                upload={sendPhotoTo("banner")}
                onBusyChange={setIsSendingPhoto}
              />
            )}
          />
        </FormCard>

        <Controller
          control={control}
          name="ingredients"
          render={({ field }) => (
            <IngredientsField
              ref={field.ref}
              value={field.value}
              onChange={field.onChange}
              onAdd={(piece) =>
                field.onChange([...getValues("ingredients"), piece])
              }
              library={library}
              error={
                errors.ingredients?.message ??
                errors.ingredients?.root?.message
              }
              onBusyChange={setIsSendingPiece}
            />
          )}
        />

        <FormCard title="Na loja">
          <Controller
            control={control}
            name="isActive"
            render={({ field }) => (
              <Switch
                label="Aparece na loja"
                hint="Desligada, os clientes não veem o slide."
                checked={field.value}
                onCheckedChange={field.onChange}
              />
            )}
          />
        </FormCard>

        <SlidePreview slide={preview} />

        {shown && (
          <FormCard title="Apagar">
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
              Apagar slide
            </Button>
          </FormCard>
        )}
      </PanelForm>

      {isPicking && (
        <MenuPicker
          title="Escolher produto ou combo"
          action="Escolher"
          emptyText="Nenhum produto no cardápio ainda."
          products={products}
          categories={categories}
          priceOf={priceOf}
          onPick={(id) => {
            setValue("productId", id, {
              shouldDirty: true,
              shouldValidate: !!errors.productId,
            });
            setIsPicking(false);
          }}
          onClose={() => setIsPicking(false)}
        />
      )}

      {shown && (
        <ConfirmDialog
          open={isAsking}
          onOpenChange={setIsAsking}
          title={`Apagar o slide ${shown.title.join(" ")}?`}
          cancelLabel="Manter slide"
          confirmLabel="Apagar slide"
          busyLabel="Apagando…"
          isDestructive
          isBusy={isDeleting}
          error={deleteError}
          onConfirm={() => remove(shown.id)}
        >
          <p>
            Ele sai da página inicial e as fotos só dele são apagadas. O produto
            e a categoria não mudam.
          </p>
        </ConfirmDialog>
      )}
    </>
  );
}
