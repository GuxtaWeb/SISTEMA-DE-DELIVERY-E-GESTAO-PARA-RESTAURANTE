"use client";

import { ArrowLeft, Trash2 } from "lucide-react";
import Link from "next/link";
import { notFound, useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { Controller, useWatch } from "react-hook-form";
import { FormCard, PanelForm } from "@/components/admin/form";
import { leaveGuard } from "@/components/admin/leave-guard";
import { CepRangesField } from "@/components/admin/settings/cep-ranges-field";
import { useSavedForm } from "@/components/admin/use-saved-form";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Field } from "@/components/ui/field";
import { MoneyField } from "@/components/ui/money-field";
import { notify } from "@/components/ui/notices";
import { Switch } from "@/components/ui/switch";
import { TextAreaField } from "@/components/ui/textarea-field";
import { useCloseOnHide } from "@/components/ui/use-close-on-hide";
import wrap from "@/components/ui/wrap.module.css";
import {
  createZone,
  deleteZone,
  updateZone,
} from "@/app/admin/(painel)/configuracoes/regioes/actions";
import { formatBRL } from "@/lib/calculations/money";
import { findZoneOverlaps } from "@/lib/calculations/zone-overlaps";
import { NO_ANSWER_NEW, trySave } from "@/lib/panel/save";
import { zoneFormOf } from "@/lib/panel/zones";
import { zoneSchema } from "@/lib/validations/delivery";
import type { DeliveryArea, DeliveryZone } from "@/types/restaurant";
import type { ZoneForm } from "@/types/settings";
import { ZoneOverlaps } from "./zone-overlaps-notice";
import { draftZone, withDraft } from "./zone-text";

const LIST = "/admin/configuracoes/regioes";
const NEW_ID = "nova";

const EMPTY: ZoneForm = {
  name: "",
  neighborhoods: "",
  cepRanges: [],
  feeCents: null,
  minOrderCents: null,
  etaMinutes: "",
  isActive: true,
};

/** Sem `zone` é uma nova; `null` é um endereço que não existe. */
export function ZoneEditor({
  zone,
  area,
}: {
  zone?: DeliveryZone | null;
  area: DeliveryArea;
}) {
  const router = useRouter();
  const [isDone, setIsDone] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [isAsking, setIsAsking] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const wasCreated = useRef(false);

  // Apagar atualiza a página antes de a tela sair: a última conhecida segura.
  const [known, setKnown] = useState(zone);
  if (zone && zone !== known) setKnown(zone);
  const shown = zone === null && isDeleting ? known : zone;

  const {
    register,
    control,
    handleSubmit,
    discard,
    setError,
    formState: { errors, isDirty, isSubmitting },
  } = useSavedForm(zoneSchema, shown ? zoneFormOf(shown) : undefined, EMPTY);

  useCloseOnHide(() => {
    setIsDone(false);
    setFormError(null);
    // "Nova" abre vazia da próxima vez.
    if (wasCreated.current) {
      wasCreated.current = false;
      discard(EMPTY);
    }
  });

  const values = useWatch({ control }) as ZoneForm;

  if (shown === null) notFound();

  const draft = draftZone(values, shown?.id ?? NEW_ID);
  const zones = draft ? withDraft(area.zones, draft) : [];
  const overlaps = findZoneOverlaps(zones).filter((overlap) =>
    overlap.zones.includes(draft!.id),
  );

  async function send(sent: ZoneForm) {
    setFormError(null);
    const result = await trySave<keyof ZoneForm, unknown>(
      () => (shown ? updateZone(shown.id, sent) : createZone(sent)),
      shown ? undefined : NO_ANSWER_NEW,
    );
    if (!result.ok) {
      // A chave não tem onde mostrar erro: ele vai para o pé, como os gerais.
      if (result.field && result.field !== "isActive") {
        setError(
          result.field,
          { message: result.error },
          { shouldFocus: true },
        );
      } else {
        setFormError(result.error);
      }
      return;
    }
    setIsDone(true);
    wasCreated.current = !shown;
    // Antes de sair: sem isso, a tela guardada voltaria aos valores antigos.
    discard(sent);
    notify.saved(shown ? "Região salva" : "Região criada");
    leaveGuard.leaveSaved(() => router.push(LIST));
  }

  // Montado no envio, e não no desenho: `send` mexe num ref.
  const save = (event: FormEvent<HTMLFormElement>) => handleSubmit(send)(event);

  async function remove(id: string) {
    setIsDeleting(true);
    setDeleteError(null);
    const result = await trySave(() => deleteZone(id));
    if (!result.ok) {
      setIsDeleting(false);
      setDeleteError(result.error);
      return;
    }
    setIsAsking(false);
    discard();
    notify.saved("Região apagada");
    // No lugar desta: o voltar não leva a uma região que não existe.
    leaveGuard.leaveSaved(() => router.replace(LIST));
  }

  const usual = (cents: number) =>
    `Vazio usa o padrão: ${formatBRL(cents)}. 0 é `;

  return (
    <>
      <PanelForm
        onSubmit={save}
        isDirty={isDirty}
        isSaving={isSubmitting || isDone}
        error={formError}
        listHref={LIST}
        saveLabel={shown ? "Salvar" : "Criar região"}
        onDiscard={() => {
          setFormError(null);
          discard();
        }}
      >
        <Link
          href={LIST}
          className="-mb-2 inline-flex min-h-11 w-fit items-center gap-2 rounded-md font-semibold underline underline-offset-4 focus-visible:outline-2"
        >
          <ArrowLeft className="size-5" strokeWidth={1.75} aria-hidden="true" />
          Voltar às regiões
        </Link>

        <FormCard title="A região">
          <Field
            label="Nome"
            hint="Como Centro ou Zona norte."
            autoComplete="off"
            maxLength={40}
            error={errors.name?.message}
            {...register("name")}
          />
          <TextAreaField
            label="Bairros"
            hint="Um por linha."
            error={errors.neighborhoods?.message}
            {...register("neighborhoods")}
          />
        </FormCard>

        <FormCard
          title="Faixas de CEP"
          description="O CEP vale mais que o nome do bairro."
        >
          <Controller
            control={control}
            name="cepRanges"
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

        <ZoneOverlaps overlaps={overlaps} zones={zones} />

        <FormCard title="Taxa e prazo">
          <Controller
            control={control}
            name="feeCents"
            render={({ field, fieldState }) => (
              <MoneyField
                ref={field.ref}
                label="Taxa de entrega"
                hint={`${usual(area.defaultFeeCents)}grátis.`}
                value={field.value}
                onValueChange={field.onChange}
                onBlur={field.onBlur}
                error={fieldState.error?.message}
              />
            )}
          />
          <Controller
            control={control}
            name="minOrderCents"
            render={({ field, fieldState }) => (
              <MoneyField
                ref={field.ref}
                label="Pedido mínimo"
                hint={`${usual(area.defaultMinOrderCents)}sem mínimo.`}
                value={field.value}
                onValueChange={field.onChange}
                onBlur={field.onBlur}
                error={fieldState.error?.message}
              />
            )}
          />
          <Field
            label="Prazo de entrega, em minutos"
            hint="De 1 a 240. Vazio não informa."
            inputMode="numeric"
            autoComplete="off"
            error={errors.etaMinutes?.message}
            {...register("etaMinutes")}
          />
          <Controller
            control={control}
            name="isActive"
            render={({ field }) => (
              <Switch
                label="Entrega nesta região"
                hint="Desligada, os clientes dela não conseguem pedir entrega."
                checked={field.value}
                onCheckedChange={field.onChange}
              />
            )}
          />
        </FormCard>

        {shown && (
          <FormCard title="Apagar região">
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
              Apagar região
            </Button>
          </FormCard>
        )}
      </PanelForm>

      {shown && (
        <ConfirmDialog
          open={isAsking}
          onOpenChange={setIsAsking}
          title={`Apagar a região ${shown.name}?`}
          cancelLabel="Manter região"
          confirmLabel="Apagar região"
          busyLabel="Apagando…"
          isDestructive
          isBusy={isDeleting}
          error={deleteError}
          onConfirm={() => remove(shown.id)}
        >
          <p>Os pedidos já feitos continuam com a taxa que tinham.</p>
          <p>
            Quem acompanha um pedido em andamento desta região deixa de ver o
            prazo.
          </p>
        </ConfirmDialog>
      )}
    </>
  );
}
