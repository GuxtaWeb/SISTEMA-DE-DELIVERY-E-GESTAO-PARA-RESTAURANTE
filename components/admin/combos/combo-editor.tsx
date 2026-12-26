"use client";

import { ArrowLeft, Trash2 } from "lucide-react";
import Link from "next/link";
import { notFound, useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { Controller, useWatch } from "react-hook-form";
import type { z } from "zod";
import { FormCard, PanelForm } from "@/components/admin/form";
import { leaveGuard } from "@/components/admin/leave-guard";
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
} from "@/components/admin/products/menu-item-fields";
import { useSavedForm } from "@/components/admin/use-saved-form";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { notify } from "@/components/ui/notices";
import { useCloseOnHide } from "@/components/ui/use-close-on-hide";
import wrap from "@/components/ui/wrap.module.css";
import {
  createCombo,
  deleteCombo,
  updateCombo,
} from "@/app/admin/(painel)/promocoes/combo-actions";
import { useMinute } from "@/hooks/use-minute";
import { toLocalInput } from "@/lib/calculations/local-time";
import {
  checkCombo,
  comboFormOf,
  previewCombo,
  savingsText,
  storeProducts,
} from "@/lib/panel/combos";
import { productSlidesGoneText } from "@/lib/panel/products";
import { NO_ANSWER_NEW, trySave } from "@/lib/panel/save";
import { comboSchema, type ComboForm } from "@/lib/validations/combo";
import type { PanelCategory, PanelProduct } from "@/types/panel";
import { ComboItemsField } from "./combo-items-field";
import { ComboPreview } from "./combo-preview";

const LIST = "/admin/promocoes";

type Draft = MenuDraft & Pick<ComboForm, "items">;

const draftOf = (form: ComboForm): Draft => ({
  ...form,
  hasPromo: form.promoPriceCents !== null,
});

const EMPTY: Draft = { ...EMPTY_MENU, items: [] };

/** Onde há lugar para o erro do servidor; o resto vai para o pé. */
const ON_SCREEN = [...MENU_FIELDS, "items"] as const;

// O preço vazio (null) é recusado pelo schema, com o texto dele.
const schema = comboSchema as unknown as z.ZodType<unknown, Draft>;

type Props = {
  /** Sem `combo` é um novo; `null` é um endereço que não existe. */
  combo?: PanelProduct | null;
  products: PanelProduct[];
  categories: PanelCategory[];
  timeZone: string;
};

export function ComboEditor({ combo, products, categories, timeZone }: Props) {
  const router = useRouter();
  const [isDone, setIsDone] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [isWaiting, setIsWaiting] = useState(false);
  const [isAsking, setIsAsking] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const wasCreated = useRef(false);

  // Apagar atualiza a página antes de a tela sair: o último conhecido segura.
  const [known, setKnown] = useState(combo);
  if (combo && combo !== known) setKnown(combo);
  const shown = combo === null && isDeleting ? known : combo;

  const saved = shown ? draftOf(comboFormOf(shown, timeZone)) : undefined;
  const form = useSavedForm<Draft>(schema, saved, EMPTY);
  const { control, handleSubmit, getValues, setError, discard } = form;
  const menu = form as unknown as MenuForm;
  const { errors, isDirty, isSubmitting } = form.formState;

  const now = useMinute();
  const draft = useWatch({ control }) as Draft;
  const preview = previewCombo(draft, {
    categories,
    nowLocal: now && toLocalInput(now.toISOString(), timeZone),
  });
  const check = checkCombo(preview, products, categories, now);

  useCloseOnHide(() => {
    setIsDone(false);
    setFormError(null);
    setIsWaiting(false);
    // "Novo" abre vazio da próxima vez.
    if (wasCreated.current) {
      wasCreated.current = false;
      discard(EMPTY);
    }
  });

  if (shown === null) notFound();

  async function send(values: Draft) {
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
    // O schema já conferiu; o servidor confere de novo.
    const input = values as ComboForm;
    const result = await trySave<keyof ComboForm, unknown>(
      () => (shown ? updateCombo(shown.id, input) : createCombo(input)),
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
    discard(values);
    notify.saved(shown ? "Combo salvo" : "Combo criado");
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
    const result = await trySave(() => deleteCombo(id));
    if (!result.ok) {
      setIsDeleting(false);
      setDeleteError(result.error);
      return;
    }
    setIsAsking(false);
    discard();
    notify.saved("Combo apagado");
    // No lugar desta: o voltar não leva a um combo que não existe.
    leaveGuard.leaveSaved(() => router.replace(LIST));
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
        saveLabel={shown ? "Salvar" : "Criar combo"}
        onDiscard={() => {
          setFormError(null);
          setIsWaiting(false);
          discard();
        }}
      >
        <BackToPromotions />

        <IdentityCard
          form={menu}
          categories={categories}
          title="O combo"
          nameHint="Como Combo Casal ou Combo Família."
          descriptionHint="Para quem é e o que vem. Aparece no cardápio."
          noun="combo"
          onBusyChange={setIsSending}
        />

        <Controller
          control={control}
          name="items"
          render={({ field }) => (
            <ComboItemsField
              ref={field.ref}
              value={field.value}
              onChange={field.onChange}
              products={products}
              categories={categories}
              now={now}
              warnings={check.warnings}
              error={errors.items?.message ?? errors.items?.root?.message}
            />
          )}
        />

        <PriceCard form={menu} timeZone={timeZone}>
          <p role="status" className="font-semibold text-pretty wrap-anywhere">
            {savingsText(preview, check)}
          </p>
        </PriceCard>

        <HighlightsCard form={menu} />
        <MenuCard form={menu} noun="combo" />

        <ComboPreview
          combo={preview}
          products={storeProducts(products, categories, now)}
          isHidden={!draft.isActive}
          isSoldOut={check.isSoldOut}
        />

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
              Apagar combo
            </Button>
          </FormCard>
        )}
      </PanelForm>

      {shown && (
        <ConfirmDialog
          open={isAsking}
          onOpenChange={setIsAsking}
          title={`Apagar o combo ${shown.name}?`}
          cancelLabel="Manter combo"
          confirmLabel="Apagar combo"
          busyLabel="Apagando…"
          isDestructive
          isBusy={isDeleting}
          error={deleteError}
          onConfirm={() => remove(shown.id)}
        >
          <p>
            Ele some do cardápio. Os produtos dele continuam e os pedidos
            antigos não mudam.
          </p>
          {slidesGone && <p>{slidesGone}</p>}
        </ConfirmDialog>
      )}
    </>
  );
}

function BackToPromotions() {
  return (
    <Link
      href={LIST}
      className="-mb-2 inline-flex min-h-11 w-fit items-center gap-2 rounded-md font-semibold underline underline-offset-4 focus-visible:outline-2"
    >
      <ArrowLeft className="size-5" strokeWidth={1.75} aria-hidden="true" />
      Voltar às promoções
    </Link>
  );
}
