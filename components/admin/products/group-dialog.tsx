"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Trash2 } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import {
  Controller,
  useFieldArray,
  useForm,
  useWatch,
  type Control,
  type FieldErrors,
  type UseFormRegister,
} from "react-hook-form";
import { CheckLink } from "@/components/admin/form";
import { useLeaveGuard } from "@/components/admin/leave-guard";
import { PhotoField } from "@/components/admin/photo-field";
import { SortableList } from "@/components/admin/sortable-list";
import { UploadsContext } from "@/components/admin/uploads-context";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Field } from "@/components/ui/field";
import { FieldError } from "@/components/ui/field-frame";
import { MoneyField } from "@/components/ui/money-field";
import { notify } from "@/components/ui/notices";
import { Stepper } from "@/components/ui/stepper";
import { Switch } from "@/components/ui/switch";
import { useCloseOnHide } from "@/components/ui/use-close-on-hide";
import wrap from "@/components/ui/wrap.module.css";
import { saveOptionGroup } from "@/app/admin/(painel)/produtos/option-group-actions";
import { formatBRL } from "@/lib/calculations/money";
import {
  draftOfGroup,
  KIND_LABEL,
  moveOf,
  newGroupForm,
  newOption,
  otherUsers,
  showsSem,
  usedByText,
} from "@/lib/panel/option-groups";
import { NO_ANSWER_NEW_GROUP, trySave } from "@/lib/panel/save";
import { createUploadGroup } from "@/lib/photos/upload-group";
import { sendPhotoTo } from "@/lib/photos/send-photo";
import { PHOTO_MISSING } from "@/lib/validations/photo";
import {
  MIN_SELECT_MAX,
  MAX_SELECT_MAX,
  OPTION_NAME_MAX,
  OPTION_QUANTITY_MAX,
  OPTIONS_MAX,
  optionGroupSchema,
  type OptionGroupForm,
} from "@/lib/validations/option-group";
import type { OptionGroupKind } from "@/types/catalog";
import type { Cents } from "@/types/order";
import type { PanelOptionGroup } from "@/types/panel";
import { PanelDialog } from "./panel-dialog";

export type GroupTarget = { group: PanelOptionGroup } | { kind: OptionGroupKind };

type Props = {
  target: GroupTarget;
  productId?: string;
  /** O que o cliente paga pelo produto agora; null enquanto não há preço. */
  basePriceCents: Cents | null;
  onClose: () => void;
  onCreated: (id: string) => void;
};

/** O grupo de opções, com formulário e gravação próprios. */
export function GroupDialog({
  target,
  productId,
  basePriceCents,
  onClose,
  onCreated,
}: Props) {
  const group = "group" in target ? target.group : null;
  // Uma vez só: a página que volta do servidor não mexe no que está aberto.
  const [{ initial, savedNames, users }] = useState(() => ({
    initial: group
      ? draftOfGroup(group)
      : newGroupForm((target as { kind: OptionGroupKind }).kind),
    savedNames: new Map(group?.options.map(({ id, name }) => [id, name])),
    users: group ? otherUsers(group, productId) : [],
  }));
  const kind = initial.kind;
  const {
    register,
    control,
    handleSubmit,
    setError,
    setFocus,
    formState: { errors, isDirty },
  } = useForm<OptionGroupForm>({
    // `raw`: a ação recebe o que foi digitado, e o servidor normaliza.
    resolver: zodResolver(optionGroupSchema, undefined, { raw: true }),
    defaultValues: initial,
  });
  const { fields, append, remove, move } = useFieldArray({
    control,
    name: "options",
    // `id` é o da opção no banco: a chave da lista usa outro nome.
    keyName: "key",
  });
  // Os `fields` guardam o nome de quando entraram: o rótulo usa o de agora.
  const typed = useWatch({ control, name: "options" });
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isDiscarding, setIsDiscarding] = useState(false);
  const [toConfirm, setToConfirm] = useState<OptionGroupForm | null>(null);
  const [busy, setBusy] = useState<ReadonlySet<string>>(new Set());
  const addButton = useRef<HTMLButtonElement>(null);
  const isChanged = isDirty || busy.size > 0;
  useLeaveGuard(isChanged);
  useCloseOnHide(onClose);

  const usedBy = usedByText(users);

  function close() {
    if (isSaving) return;
    if (isChanged) setIsDiscarding(true);
    else onClose();
  }

  async function send(values: OptionGroupForm) {
    setIsSaving(true);
    const result = await trySave<keyof OptionGroupForm, { id: string }>(
      () => saveOptionGroup(group?.id ?? null, values),
      group ? undefined : NO_ANSWER_NEW_GROUP,
    );
    setIsSaving(false);
    setToConfirm(null);
    if (!result.ok) {
      if (result.field === "name") {
        setError("name", { message: result.error }, { shouldFocus: true });
      } else setFormError(result.error);
      return;
    }
    if (group) notify.saved("Grupo salvo");
    else {
      onCreated(result.data.id);
      notify.saved("Grupo criado. Salve o produto para ele aparecer na loja.");
    }
    onClose();
  }

  const submit = handleSubmit((values) => {
    setFormError(null);
    if (busy.size > 0) {
      return setFormError("Espere a foto terminar de enviar.");
    }
    if (usedBy) return setToConfirm(values);
    return send(values);
  });

  function add() {
    if (fields.length >= OPTIONS_MAX) return;
    append(newOption(), { focusName: `options.${fields.length}.name` });
  }

  function removeAt(index: number) {
    remove(index);
    const next = Math.min(index, fields.length - 2);
    // Depois de a linha sair da tela.
    setTimeout(() => {
      if (next < 0) addButton.current?.focus();
      else setFocus(`options.${next}.name`);
    });
  }

  /** Enter não salva no meio da lista: passa adiante ou abre mais uma. */
  function enter(event: KeyboardEvent<HTMLInputElement>, index: number) {
    if (event.key !== "Enter") return;
    event.preventDefault();
    if (index < fields.length - 1) setFocus(`options.${index + 1}.name`);
    else if (event.currentTarget.value.trim()) add();
  }

  const listError = errors.options?.message ?? errors.options?.root?.message;

  return (
    <PanelDialog
      open
      onClose={close}
      title={`${group ? "Editar" : "Criar"}: ${KIND_LABEL[kind].toLowerCase()}`}
    >
      <form
        noValidate
        className="flex flex-1 flex-col"
        onSubmit={(event) => {
          event.preventDefault();
          event.stopPropagation();
          if (!isSaving) submit(event);
        }}
      >
        <div className="flex flex-1 flex-col gap-4 p-[min(1rem,4vw)]">
          {usedBy && (
            <p className="rounded-lg border border-input p-3 font-semibold text-pretty wrap-anywhere">
              {usedBy}
            </p>
          )}
          <Field
            label="Nome do grupo"
            hint="É o título que o cliente vê acima das opções."
            maxLength={OPTION_NAME_MAX}
            autoComplete="off"
            error={errors.name?.message}
            {...register("name")}
          />
          {kind === "size" && (
            <p className="text-pretty text-muted-foreground">
              O menor tamanho fica em R$ 0,00, porque é o preço do produto.
              Nos outros, escreva só o que soma.
            </p>
          )}
          <div>
            <h3 className="mb-1.5 font-semibold">Opções</h3>
            <SortableList
              label="Opções do grupo"
              items={fields}
              getId={(field) => field.key}
              getLabel={(field) => {
                const index = fields.findIndex((it) => it.key === field.key);
                return typed[index]?.name || `opção ${index + 1}`;
              }}
              onReorder={(keys) => {
                const moved = moveOf(
                  fields.map((field) => field.key),
                  keys,
                );
                if (moved) move(...moved);
              }}
              renderItem={(field) => {
                const index = fields.findIndex((it) => it.key === field.key);
                return (
                  <OptionRow
                    kind={kind}
                    index={index}
                    control={control}
                    register={register}
                    errors={errors.options?.[index]}
                    savedName={
                      field.id === null
                        ? undefined
                        : savedNames.get(field.id)
                    }
                    basePriceCents={basePriceCents}
                    onEnter={(event) => enter(event, index)}
                    onRemove={() => removeAt(index)}
                    onBusyChange={(isBusy) =>
                      setBusy((current) => {
                        const next = new Set(current);
                        if (isBusy) next.add(field.key);
                        else next.delete(field.key);
                        return next;
                      })
                    }
                  />
                );
              }}
            />
            {listError && <FieldError>{listError}</FieldError>}
            <Button
              ref={addButton}
              variant="outline"
              size="lg"
              className={`${wrap.button} mt-2`}
              disabled={fields.length >= OPTIONS_MAX}
              onClick={add}
            >
              <Plus strokeWidth={1.75} aria-hidden="true" />
              Adicionar opção
            </Button>
          </div>
          {kind === "extra" && (
            <>
              <Count
                control={control}
                name="minSelect"
                label="O cliente precisa escolher pelo menos"
                countOf="escolhas no mínimo"
                min={0}
                max={MIN_SELECT_MAX}
                error={errors.minSelect?.message}
              />
              <Count
                control={control}
                name="maxSelect"
                label="Pode escolher até"
                countOf="escolhas no máximo"
                min={1}
                max={MAX_SELECT_MAX}
                error={errors.maxSelect?.message}
              />
            </>
          )}
        </div>
        <div
          data-save-bar
          className="sticky bottom-0 border-t bg-popover p-[min(0.75rem,3vw)]"
        >
          <div role="alert">
            {formError && (
              <div className="mb-2">
                <FieldError>{formError}</FieldError>
                {formError === NO_ANSWER_NEW_GROUP && (
                  <CheckLink href="/admin/produtos/novo">
                    Abrir um produto em outra aba
                  </CheckLink>
                )}
              </div>
            )}
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              variant="ghost"
              size="lg"
              className={wrap.button}
              onClick={close}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              size="lg"
              className={`${wrap.button} aria-disabled:opacity-60`}
              aria-disabled={isSaving || undefined}
            >
              {isSaving ? "Salvando…" : "Salvar grupo"}
            </Button>
          </div>
        </div>
      </form>

      <ConfirmDialog
        open={toConfirm !== null}
        onOpenChange={(open) => !open && setToConfirm(null)}
        title="Mudar em todos os produtos?"
        cancelLabel="Voltar"
        confirmLabel="Mudar em todos"
        busyLabel="Salvando…"
        isBusy={isSaving}
        onConfirm={() => toConfirm && send(toConfirm)}
      >
        <p>{usedBy}</p>
      </ConfirmDialog>

      <ConfirmDialog
        open={isDiscarding}
        onOpenChange={setIsDiscarding}
        title="Fechar sem salvar?"
        cancelLabel="Continuar aqui"
        confirmLabel="Fechar sem salvar"
        isDestructive
        onConfirm={onClose}
      >
        <p>O que você mudou neste grupo ainda não foi salvo.</p>
      </ConfirmDialog>
    </PanelDialog>
  );
}

function Count({
  control,
  name,
  label,
  countOf,
  min,
  max,
  error,
}: {
  control: Control<OptionGroupForm>;
  name: "minSelect" | "maxSelect" | `options.${number}.maxQuantity`;
  label: string;
  countOf: string;
  min: 0 | 1;
  max: number;
  error?: string;
}) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <div>
          <p className="mb-1.5 font-semibold">{label}</p>
          <Stepper
            isCount
            label={countOf}
            value={field.value}
            min={min}
            max={max}
            onChange={field.onChange}
          />
          <div role="alert">{error && <FieldError>{error}</FieldError>}</div>
        </div>
      )}
    />
  );
}

function OptionRow({
  kind,
  index,
  control,
  register,
  errors,
  savedName,
  basePriceCents,
  onEnter,
  onRemove,
  onBusyChange,
}: {
  kind: OptionGroupKind;
  index: number;
  control: Control<OptionGroupForm>;
  register: UseFormRegister<OptionGroupForm>;
  errors?: FieldErrors<OptionGroupForm["options"][number]>;
  savedName?: string;
  basePriceCents: Cents | null;
  onEnter: (event: KeyboardEvent<HTMLInputElement>) => void;
  onRemove: () => void;
  onBusyChange: (isBusy: boolean) => void;
}) {
  const [name, price, photo] = useWatch({
    control,
    name: [
      `options.${index}.name`,
      `options.${index}.priceCents`,
      `options.${index}.photo`,
    ],
  });
  // Cada linha com o seu grupo: tirar a opção cancela só a foto dela.
  const [uploads] = useState(() => createUploadGroup(onBusyChange));
  useEffect(() => () => uploads.cancelAll(), [uploads]);

  const isRemoval = kind === "removal";
  const hasSem = isRemoval && showsSem(name, savedName);
  const total =
    kind === "size" &&
    basePriceCents !== null &&
    Number.isInteger(price) &&
    price >= 0
      ? `O cliente paga ${formatBRL(basePriceCents + price)}`
      : undefined;
  const photoError =
    errors?.photo && (errors.photo.message ?? PHOTO_MISSING);
  const nameField = register(`options.${index}.name`);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-start gap-2">
        {hasSem && (
          <span aria-hidden="true" className="mt-10 font-semibold">
            Sem
          </span>
        )}
        <Field
          className="min-w-0 flex-1"
          label={
            isRemoval
              ? "Ingrediente"
              : kind === "size"
                ? "Nome do tamanho"
                : "Nome do adicional"
          }
          hint={isRemoval ? "Escreva só o ingrediente: cebola" : undefined}
          maxLength={hasSem ? OPTION_NAME_MAX - 4 : OPTION_NAME_MAX}
          autoComplete="off"
          enterKeyHint="next"
          error={errors?.name?.message ?? errors?.id?.message}
          onKeyDown={onEnter}
          {...nameField}
        />
      </div>
      {!isRemoval && (
        <Controller
          control={control}
          name={`options.${index}.priceCents`}
          render={({ field }) => (
            <MoneyField
              ref={field.ref}
              name={field.name}
              label={kind === "size" ? "Soma ao preço" : "Preço"}
              hint={total}
              value={field.value}
              onValueChange={field.onChange}
              onBlur={field.onBlur}
              error={errors?.priceCents?.message}
            />
          )}
        />
      )}
      {kind === "extra" && (
        <Count
          control={control}
          name={`options.${index}.maxQuantity`}
          label="Até quantos de cada"
          countOf={`${name || "este adicional"} de cada`}
          min={1}
          max={OPTION_QUANTITY_MAX}
          error={errors?.maxQuantity?.message}
        />
      )}
      <Controller
        control={control}
        name={`options.${index}.isAvailable`}
        render={({ field }) => (
          <Switch
            label="Acabou"
            checked={!field.value}
            onCheckedChange={(isOut) => field.onChange(!isOut)}
          />
        )}
      />
      <details
        className="wrap-anywhere"
        open={photoError ? true : undefined}
      >
        <summary className="flex min-h-11 cursor-pointer items-center rounded-md font-semibold focus-visible:outline-2">
          {photo ? "Foto (opcional): com foto" : "Foto (opcional)"}
        </summary>
        <UploadsContext value={uploads}>
          <Controller
            control={control}
            name={`options.${index}.photo`}
            render={({ field }) => (
              <PhotoField
                ref={field.ref}
                label={`Foto de ${name || "nova opção"}`}
                error={photoError}
                value={field.value}
                onChange={field.onChange}
                upload={sendPhotoTo("opcoes")}
              />
            )}
          />
        </UploadsContext>
      </details>
      <Button
        variant="ghost"
        size="lg"
        className={`${wrap.button} w-fit text-destructive`}
        onClick={() => {
          uploads.cancelAll();
          onRemove();
        }}
      >
        <Trash2 strokeWidth={1.75} aria-hidden="true" />
        Tirar da lista
      </Button>
    </div>
  );
}
