"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, Copy, Trash2 } from "lucide-react";
import Link from "next/link";
import { notFound, useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { Controller, useForm, useWatch, type Resolver } from "react-hook-form";
import { FormCard, PanelForm } from "@/components/admin/form";
import { leaveGuard } from "@/components/admin/leave-guard";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { notify } from "@/components/ui/notices";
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
} from "@/lib/panel/products";
import { NO_ANSWER_NEW, trySave } from "@/lib/panel/save";
import { productSchema, type ProductForm } from "@/lib/validations/product";
import type {
  PanelCategory,
  PanelOptionGroup,
  PanelProduct,
} from "@/types/panel";
import { GroupDialog, type GroupTarget } from "./group-dialog";
import { GroupPicker } from "./group-picker";
import {
  EMPTY_MENU,
  HighlightsCard,
  IdentityCard,
  isOffScreen,
  MENU_FIELDS,
  MenuCard,
  PriceCard,
  PROMO_MISSING,
  refuseHalfDate,
  type MenuDraft,
  type MenuForm,
} from "./menu-item-fields";
import { OptionsCard } from "./options-card";
import { ProductPreview } from "./product-preview";

const LIST = "/admin/produtos";

type Draft = MenuDraft & Pick<ProductForm, "groupIds">;

const draftOf = (form: ProductForm): Draft => ({
  ...form,
  hasPromo: form.promoPriceCents !== null,
});

const EMPTY: Draft = { ...EMPTY_MENU, groupIds: [] };

/** Onde há lugar para o erro do servidor; o resto vai para o pé. */
const ON_SCREEN = [...MENU_FIELDS, "groupIds"] as const;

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
  const form = useForm<Draft, unknown, ProductForm>({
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
  const {
    control,
    handleSubmit,
    reset,
    getValues,
    setValue,
    setError,
    formState,
  } = form;
  const menu = form as unknown as MenuForm;
  const { errors, isDirty, isSubmitting } = formState;
  const groupIds = useWatch({ control, name: "groupIds" });
  const now = useMinute();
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
        { message: PROMO_MISSING },
        { shouldFocus: true },
      );
      return;
    }
    const result = await trySave<keyof ProductForm, unknown>(
      () => (shown ? updateProduct(shown.id, values) : createProduct(values)),
      shown ? undefined : NO_ANSWER_NEW,
    );
    if (!result.ok) {
      const field = ON_SCREEN.find((name) => name === result.field);
      if (field && !isOffScreen(field, values)) {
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
    if (refuseHalfDate(event, menu)) return;
    handleSubmit(send)(event);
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
    const result = await trySave<never, { id: string }>(
      () => duplicateProduct(id),
      NO_ANSWER_NEW,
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
        listHref={LIST}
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

        <IdentityCard
          form={menu}
          categories={categories}
          title="O produto"
          nameHint="Como X-Salada ou Suco de laranja."
          descriptionHint="O que vem no prato. Aparece no cardápio."
          noun="produto"
          onBusyChange={setIsSending}
        />

        <PriceCard form={menu} timeZone={timeZone} />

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

        <HighlightsCard form={menu} />
        <MenuCard form={menu} noun="produto" />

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
