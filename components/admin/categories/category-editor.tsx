"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, Trash2 } from "lucide-react";
import Link from "next/link";
import { notFound, useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { Controller, useForm } from "react-hook-form";
import { FormCard, PanelForm } from "@/components/admin/form";
import { leaveGuard } from "@/components/admin/leave-guard";
import { SceneField } from "@/components/admin/scene-field";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Field } from "@/components/ui/field";
import { notify } from "@/components/ui/notices";
import { Switch } from "@/components/ui/switch";
import { TextAreaField } from "@/components/ui/textarea-field";
import { useCloseOnHide } from "@/components/ui/use-close-on-hide";
import wrap from "@/components/ui/wrap.module.css";
import {
  createCategory,
  deleteCategory,
  updateCategory,
} from "@/app/admin/(painel)/categorias/actions";
import {
  categoryFormOf,
  inUseText,
  slidesGoneText,
} from "@/lib/panel/categories";
import { NO_ANSWER_NEW, trySave } from "@/lib/panel/save";
import { sceneIds } from "@/lib/scenes/scenes";
import {
  CATEGORY_DESCRIPTION_MAX,
  CATEGORY_NAME_MAX,
  categorySchema,
  type CategoryForm,
} from "@/lib/validations/category";
import type { PanelCategory } from "@/types/panel";

const LIST = "/admin/categorias";

const EMPTY: CategoryForm = {
  name: "",
  description: "",
  sceneId: sceneIds[0],
  isActive: true,
};

/** Sem `category` é uma nova; `null` é um endereço que não existe. */
export function CategoryEditor({
  category,
}: {
  category?: PanelCategory | null;
}) {
  const router = useRouter();
  const [isDone, setIsDone] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [isAsking, setIsAsking] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const wasCreated = useRef(false);

  // Apagar atualiza a página antes de a tela sair: a última conhecida segura.
  const [known, setKnown] = useState(category);
  if (category && category !== known) setKnown(category);
  const shown = category === null && isDeleting ? known : category;

  const saved = shown ? categoryFormOf(shown) : undefined;
  const { register, control, handleSubmit, reset, setError, formState } =
    useForm<CategoryForm>({
      resolver: zodResolver(categorySchema),
      defaultValues: saved ?? EMPTY,
      // A tela guardada pelo Next reaparece com o que está salvo agora, sem
      // passar por cima do que foi digitado e ainda não foi salvo.
      values: saved,
      resetOptions: { keepDirtyValues: true },
    });
  const { errors, isDirty, isSubmitting } = formState;
  /** O `reset` herda o `resetOptions`: para descartar, é preciso desligar. */
  const resetAll = (values?: CategoryForm) =>
    reset(values, { keepDirtyValues: false });

  useCloseOnHide(() => {
    setIsDone(false);
    setFormError(null);
    // "Nova" abre vazia da próxima vez.
    if (wasCreated.current) {
      wasCreated.current = false;
      resetAll(EMPTY);
    }
  });

  if (shown === null) notFound();

  async function send(values: CategoryForm) {
    setFormError(null);
    const result = await trySave<keyof CategoryForm, unknown>(
      () => (shown ? updateCategory(shown.id, values) : createCategory(values)),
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
    resetAll(values);
    notify.saved(shown ? "Categoria salva" : "Categoria criada");
    leaveGuard.leaveSaved(() => router.push(LIST));
  }

  // Montado no envio, e não no desenho: `send` mexe num ref.
  const save = (event: FormEvent<HTMLFormElement>) => handleSubmit(send)(event);

  async function remove(id: string) {
    setIsDeleting(true);
    setDeleteError(null);
    const result = await trySave(() => deleteCategory(id));
    if (!result.ok) {
      setIsDeleting(false);
      setDeleteError(result.error);
      return;
    }
    setIsAsking(false);
    resetAll();
    notify.saved("Categoria apagada");
    // No lugar desta: o voltar não leva a uma categoria que não existe.
    leaveGuard.leaveSaved(() => router.replace(LIST));
  }

  const slidesGone = shown && slidesGoneText(shown.slideCount);

  return (
    <>
      <PanelForm
        onSubmit={save}
        isDirty={isDirty}
        isSaving={isSubmitting || isDone}
        error={formError}
        listHref={LIST}
        saveLabel={shown ? "Salvar" : "Criar categoria"}
        onDiscard={() => {
          setFormError(null);
          resetAll();
        }}
      >
        <Link
          href={LIST}
          className="-mb-2 inline-flex min-h-11 w-fit items-center gap-2 rounded-md font-semibold underline underline-offset-4 focus-visible:outline-2"
        >
          <ArrowLeft className="size-5" strokeWidth={1.75} aria-hidden="true" />
          Voltar às categorias
        </Link>

        <FormCard title="A categoria">
          <Field
            label="Nome"
            hint="Como Lanches, Bebidas ou Sobremesas."
            maxLength={CATEGORY_NAME_MAX}
            autoComplete="off"
            error={errors.name?.message}
            {...register("name")}
          />
          <TextAreaField
            label="Descrição"
            hint="Uma frase curta, que aparece no cardápio junto da categoria."
            maxLength={CATEGORY_DESCRIPTION_MAX}
            error={errors.description?.message}
            {...register("description")}
          />
          <Controller
            control={control}
            name="sceneId"
            render={({ field }) => (
              <SceneField
                ref={field.ref}
                label="Visual"
                hint="As cores que a categoria usa na loja."
                value={field.value}
                onValueChange={field.onChange}
                onBlur={field.onBlur}
                error={errors.sceneId?.message}
              />
            )}
          />
          <Controller
            control={control}
            name="isActive"
            render={({ field }) => (
              <Switch
                label="Aparece no cardápio"
                hint="Desligada, os clientes não veem a categoria."
                checked={field.value}
                onCheckedChange={field.onChange}
              />
            )}
          />
        </FormCard>

        {shown && (
          <FormCard title="Apagar categoria">
            {shown.productCount > 0 ? (
              <p className="text-pretty wrap-anywhere">
                {inUseText(shown.productCount)}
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
                Apagar categoria
              </Button>
            )}
          </FormCard>
        )}
      </PanelForm>

      {shown && (
        <ConfirmDialog
          open={isAsking}
          onOpenChange={setIsAsking}
          title={`Apagar a categoria ${shown.name}?`}
          cancelLabel="Manter categoria"
          confirmLabel="Apagar categoria"
          busyLabel="Apagando…"
          isDestructive
          isBusy={isDeleting}
          error={deleteError}
          onConfirm={() => remove(shown.id)}
        >
          <p>Ela some do cardápio. Os pedidos antigos não mudam.</p>
          {slidesGone && <p>{slidesGone}</p>}
        </ConfirmDialog>
      )}
    </>
  );
}
