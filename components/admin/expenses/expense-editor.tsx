"use client";

import { ArrowLeft, CircleCheck, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { notFound, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Controller } from "react-hook-form";
import {
  createExpense,
  deleteExpense,
  updateExpense,
} from "@/app/admin/(painel)/despesas/actions";
import { FormCard, PanelForm } from "@/components/admin/form";
import { leaveGuard } from "@/components/admin/leave-guard";
import { useSavedForm } from "@/components/admin/use-saved-form";
import { Button, buttonVariants } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Field } from "@/components/ui/field";
import { MoneyField } from "@/components/ui/money-field";
import { notify } from "@/components/ui/notices";
import { SelectField } from "@/components/ui/select-field";
import { TextAreaField } from "@/components/ui/textarea-field";
import { useCloseOnHide } from "@/components/ui/use-close-on-hide";
import wrap from "@/components/ui/wrap.module.css";
import { formatBRL } from "@/lib/calculations/money";
import {
  EXPENSES_PATH,
  expenseFormOf,
  newExpenseForm,
} from "@/lib/panel/expenses";
import { dayText, EXPENSE_CATEGORY } from "@/lib/panel/finance-text";
import { trySave } from "@/lib/panel/save";
import { randomId } from "@/lib/utils/random-id";
import {
  EXPENSE_DESCRIPTION_MAX,
  EXPENSE_NAME_MAX,
  expenseCategories,
  expenseSchema,
} from "@/lib/validations/expense";
import type { Expense, ExpenseForm } from "@/types/finance";

const categoryOptions = expenseCategories.map((value) => ({
  value,
  label: EXPENSE_CATEGORY[value],
}));

/** Sem `expense` é uma nova; `null` é um endereço que não existe. */
export function ExpenseEditor({
  expense,
  today,
  listHref = EXPENSES_PATH,
}: {
  expense?: Expense | null;
  /** O dia de hoje no fuso do restaurante. */
  today: string;
  /** A lista de onde se veio, com o filtro. */
  listHref?: string;
}) {
  const router = useRouter();
  const [isDone, setIsDone] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  /** A que acabou de ser lançada, enquanto se decide o próximo passo. */
  const [created, setCreated] = useState<ExpenseForm | null>(null);
  const [isAsking, setIsAsking] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  /**
   * O id da nova, do primeiro envio até saber que foi gravada: repetir o envio
   * não cria outra.
   */
  const newId = useRef<string | null>(null);
  const again = useRef<HTMLButtonElement>(null);
  const goesOn = useRef(false);

  // Apagar atualiza a página antes de a tela sair: a última conhecida segura.
  const [known, setKnown] = useState(expense);
  if (expense && expense !== known) setKnown(expense);
  const shown = expense === null && isDeleting ? known : expense;

  const {
    register,
    control,
    handleSubmit,
    discard,
    setError,
    setFocus,
    formState: { errors, isDirty, isSubmitting },
  } = useSavedForm(
    expenseSchema,
    // A nova também acompanha: na virada do dia, a data não mexida muda junto.
    shown ? expenseFormOf(shown) : newExpenseForm(today),
  );

  useCloseOnHide(() => {
    setIsDone(false);
    setFormError(null);
    setCreated(null);
    // "Nova" abre vazia da próxima vez, a não ser com algo por salvar.
    if (!shown && (!isDirty || leaveGuard.isLeaving())) {
      newId.current = null;
      discard(newExpenseForm(today));
    }
  });

  useEffect(() => {
    if (created) again.current?.focus();
    else if (goesOn.current) {
      goesOn.current = false;
      setFocus("name");
    }
  }, [created, setFocus]);

  if (shown === null) notFound();

  async function send(sent: ExpenseForm) {
    setFormError(null);
    const id = shown?.id ?? (newId.current ??= randomId());
    // Repetir é seguro também na nova: o id é o mesmo.
    const result = await trySave<keyof ExpenseForm, null>(() =>
      shown ? updateExpense(id, sent) : createExpense(id, sent),
    );
    if (!result.ok) {
      if (result.field) {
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
    if (!shown) {
      newId.current = null;
      const { spentOn, category } = sent;
      discard({ ...newExpenseForm(today), spentOn, category });
      setCreated(sent);
      notify.saved("Despesa lançada");
      return;
    }
    setIsDone(true);
    // Antes de sair: sem isso, a tela guardada voltaria aos valores antigos.
    discard(sent);
    notify.saved("Despesa salva");
    leaveGuard.leaveSaved(() => router.push(listHref));
  }

  // Montado no envio, e não no desenho: `send` mexe num ref.
  const save = (event: FormEvent<HTMLFormElement>) => handleSubmit(send)(event);

  async function remove(id: string) {
    setIsDeleting(true);
    setDeleteError(null);
    const result = await trySave(() => deleteExpense(id));
    if (!result.ok) {
      setIsDeleting(false);
      setDeleteError(result.error);
      return;
    }
    setIsAsking(false);
    discard();
    notify.saved("Despesa apagada");
    // No lugar desta: o voltar não leva a uma despesa que não existe.
    leaveGuard.leaveSaved(() => router.replace(listHref));
  }

  if (created) {
    return (
      <div className="mx-auto flex w-full max-w-[42rem] flex-col gap-4 p-[min(0.75rem,4vw)] wrap-anywhere">
        <section className="flex flex-col gap-3 rounded-lg border bg-card p-[min(1rem,5vw)]">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <CircleCheck
              className="size-6 shrink-0"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            Despesa lançada
          </h2>
          <p>
            {created.name.trim()}, {formatBRL(created.amountCents!)}, em{" "}
            {dayText(created.spentOn)}.
          </p>
          <p className="text-sm text-pretty text-muted-foreground">
            “Lançar outra” mantém a data e a categoria.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              ref={again}
              size="lg"
              className={wrap.button}
              onClick={() => {
                goesOn.current = true;
                setCreated(null);
              }}
            >
              <Plus strokeWidth={1.75} aria-hidden="true" />
              Lançar outra
            </Button>
            <Link
              href={listHref}
              className={buttonVariants({
                variant: "outline",
                size: "lg",
                className: wrap.button,
              })}
            >
              Ver despesas
            </Link>
          </div>
        </section>
      </div>
    );
  }

  return (
    <>
      <PanelForm
        onSubmit={save}
        isDirty={isDirty}
        isSaving={isSubmitting || isDone}
        error={formError}
        saveLabel={shown ? "Salvar" : "Lançar despesa"}
        onDiscard={() => {
          setFormError(null);
          // O que vier depois é outra despesa.
          newId.current = null;
          discard();
        }}
      >
        <Link
          href={listHref}
          className="-mb-2 inline-flex min-h-11 w-fit items-center gap-2 rounded-md font-semibold underline underline-offset-4 focus-visible:outline-2"
        >
          <ArrowLeft className="size-5" strokeWidth={1.75} aria-hidden="true" />
          Voltar às despesas
        </Link>

        <FormCard title="A despesa">
          <Field
            label="Nome"
            hint="Como Conta de luz ou Compra no mercado."
            autoComplete="off"
            maxLength={EXPENSE_NAME_MAX}
            error={errors.name?.message}
            {...register("name")}
          />
          <Controller
            control={control}
            name="category"
            render={({ field, fieldState }) => (
              <SelectField
                ref={field.ref}
                label="Categoria"
                options={categoryOptions}
                value={field.value}
                onValueChange={field.onChange}
                onBlur={field.onBlur}
                error={fieldState.error?.message}
              />
            )}
          />
          <Controller
            control={control}
            name="amountCents"
            render={({ field, fieldState }) => (
              <MoneyField
                ref={field.ref}
                label="Valor"
                value={field.value}
                onValueChange={field.onChange}
                onBlur={field.onBlur}
                error={fieldState.error?.message}
              />
            )}
          />
          <Field
            label="Data do gasto"
            type="date"
            max={today}
            error={errors.spentOn?.message}
            {...register("spentOn")}
          />
          <TextAreaField
            label="Descrição"
            hint="Se quiser, um detalhe para lembrar depois."
            maxLength={EXPENSE_DESCRIPTION_MAX}
            error={errors.description?.message}
            {...register("description")}
          />
        </FormCard>

        {shown && (
          <FormCard title="Apagar despesa">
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
              Apagar despesa
            </Button>
          </FormCard>
        )}
      </PanelForm>

      {shown && (
        <ConfirmDialog
          open={isAsking}
          onOpenChange={setIsAsking}
          title={`Apagar a despesa ${shown.name}, de ${formatBRL(shown.amountCents)}?`}
          cancelLabel="Manter despesa"
          confirmLabel="Apagar despesa"
          busyLabel="Apagando…"
          isDestructive
          isBusy={isDeleting}
          error={deleteError}
          onConfirm={() => remove(shown.id)}
        >
          <p>
            O resultado do período que inclui {dayText(shown.spentOn)} vai mudar.
            Não dá para desfazer.
          </p>
        </ConfirmDialog>
      )}
    </>
  );
}
