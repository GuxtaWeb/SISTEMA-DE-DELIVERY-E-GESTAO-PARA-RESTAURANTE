"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { FormCard, PanelForm } from "@/components/admin/form";
import { PhotoField, type PhotoValue } from "@/components/admin/photo-field";
import { AdminPage } from "@/components/admin/shell/admin-page";
import { SortableList } from "@/components/admin/sortable-list";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Field } from "@/components/ui/field";
import { MoneyField } from "@/components/ui/money-field";
import { notify } from "@/components/ui/notices";
import { SelectField } from "@/components/ui/select-field";
import { Switch } from "@/components/ui/switch";
import { TextAreaField } from "@/components/ui/textarea-field";
import wrap from "@/components/ui/wrap.module.css";
import type { SendPhoto } from "@/lib/photos/photo-upload";
import { sendPhotoTo } from "@/lib/photos/send-photo";

const CATEGORIES = [
  { value: "pratos", label: "Pratos feitos" },
  { value: "lanches", label: "Lanches" },
  { value: "bebidas", label: "Bebidas", hint: "Sucos, refrigerantes e água" },
  { value: "antigas", label: "Sazonais", isDisabled: true },
];

const UPLOADS = [
  { value: "quick", label: "Envio rápido" },
  { value: "slow", label: "Envio demorado" },
  { value: "silent", label: "Sem andamento" },
  { value: "fail", label: "Envio que falha" },
  { value: "real", label: "Envio de verdade (precisa ter entrado)" },
] as const;

type Upload = (typeof UPLOADS)[number]["value"];

const schema = z.object({
  name: z.string().trim().min(1, "Dê um nome ao prato"),
  description: z.string(),
  price: z
    .number({ error: "Informe o preço" })
    .nullable()
    // Sem o boolean, o tipo sairia sem o null que o formulário começa tendo.
    .refine((price): boolean => price !== null, "Informe o preço"),
  promo: z.number().nullable(),
  category: z
    .string()
    .nullable()
    .refine((category): boolean => category !== null, "Escolha a categoria"),
  isVisible: z.boolean(),
  photo: z.custom<PhotoValue | null>(),
  banner: z.custom<PhotoValue | null>(),
  logo: z.custom<PhotoValue | null>(),
});

type Dish = z.infer<typeof schema>;

const START: Dish = {
  name: "Feijoada da casa",
  description: "Com arroz, couve, farofa e laranja.",
  price: 3990,
  promo: null,
  category: "pratos",
  isVisible: true,
  photo: null,
  banner: null,
  logo: null,
};

const wait = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => {
      clearTimeout(timer);
      reject(new Error("Cancelado"));
    });
  });

/** Um envio de mentira: nada sai do aparelho. */
function fakeUpload(mode: Upload): SendPhoto {
  return async ({ blob, width, height }, { signal, onProgress }) => {
    const step = mode === "slow" ? 800 : 150;
    for (let part = 1; part <= 10; part++) {
      await wait(step, signal);
      if (mode === "fail" && part === 6) throw new Error("Sem conexão");
      if (mode !== "silent") onProgress(part / 10);
    }
    return {
      path: `produtos/${crypto.randomUUID()}.webp`,
      width,
      height,
      src: URL.createObjectURL(blob),
    };
  };
}

const named = (...names: string[]) =>
  names.map((name) => ({ id: name, name }));

/** Uma lista que guarda a própria ordem, como a tela faz antes de salvar. */
function DishList({ start, label }: { start: string[]; label: string }) {
  const [items, setItems] = useState(() => named(...start));

  return (
    <SortableList
      label={label}
      items={items}
      getId={(item) => item.id}
      getLabel={(item) => item.name}
      onReorder={(ids) => {
        setItems(named(...ids));
        notify.saved("Ordem salva");
      }}
      renderItem={(item) => (
        <p className="flex min-h-9 items-center font-semibold wrap-anywhere">
          {item.name}
        </p>
      )}
    />
  );
}

const GROUPS = [
  { id: "Tamanho", options: ["Pequeno", "Médio", "Grande"] },
  {
    id: "Adicionais",
    options: ["Ovo frito", "Bacon", "Queijo coalho", "Vinagrete da casa"],
  },
];

function NestedLists() {
  const [groups, setGroups] = useState(GROUPS);

  return (
    <SortableList
      label="Grupos de opções"
      items={groups}
      getId={(group) => group.id}
      getLabel={(group) => group.id}
      onReorder={(ids) =>
        setGroups(ids.map((id) => groups.find((group) => group.id === id)!))
      }
      renderItem={(group) => (
        <>
          <p className="mb-2 flex min-h-9 items-center font-semibold">
            {group.id}
          </p>
          <DishList start={group.options} label={`Opções de ${group.id}`} />
        </>
      )}
    />
  );
}

const LONG = Array.from({ length: 30 }, (_, index) =>
  index % 7 === 3
    ? `Prato ${index + 1}: moqueca de banana-da-terra com pirão e arroz de coco`
    : `Prato ${index + 1}`,
);

/** Cada peça do painel, com dados inventados. */
export function Pieces() {
  const [willFail, setWillFail] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uploadMode, setUploadMode] = useState<Upload>("quick");
  const [sending, setSending] = useState(0);
  const [isWaiting, setIsWaiting] = useState(false);
  const [isAsking, setIsAsking] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isSoldOut, setIsSoldOut] = useState(false);
  const [isSwitching, setIsSwitching] = useState(false);
  const { register, control, handleSubmit, reset, formState } = useForm<Dish>({
    resolver: zodResolver(schema),
    defaultValues: START,
  });
  const { errors, isDirty, isSubmitting } = formState;
  const upload =
    uploadMode === "real" ? sendPhotoTo("produtos") : fakeUpload(uploadMode);
  const countSending = (isBusy: boolean) =>
    setSending((count) => count + (isBusy ? 1 : -1));
  // O pedido de esperar sai sozinho quando o último envio acaba.
  if (isWaiting && sending === 0) setIsWaiting(false);

  const save = handleSubmit(async (dish) => {
    setError(null);
    if (sending > 0) return setIsWaiting(true);
    await wait(1200);
    if (willFail) {
      setError("Não deu para salvar. Confira a internet e tente de novo.");
      return;
    }
    reset(dish);
    notify.saved("Prato salvo");
  });

  async function remove() {
    setIsDeleting(true);
    setDeleteError(null);
    await wait(1200);
    setIsDeleting(false);
    if (willFail) {
      setDeleteError("Não deu para apagar. Tente de novo.");
      return;
    }
    setIsAsking(false);
    notify.saved("Categoria apagada");
  }

  return (
    <AdminPage title="Peças">
      <PanelForm
        onSubmit={save}
        isDirty={isDirty}
        isSaving={isSubmitting}
        error={isWaiting ? "Espere a foto terminar de enviar." : error}
        onDiscard={() => {
          setError(null);
          reset();
        }}
      >
        <FormCard
          title="Simulação"
          description="Vale para este exemplo. Só o envio de verdade grava a foto."
        >
          <Switch
            label="Salvar e apagar falham"
            checked={willFail}
            onCheckedChange={setWillFail}
          />
          <SelectField
            label="Como a foto é enviada"
            options={UPLOADS}
            value={uploadMode}
            onValueChange={setUploadMode}
          />
        </FormCard>

        <FormCard
          title="O prato"
          description="Mude algo e toque num link: a tela pergunta antes de sair."
        >
          <Controller
            control={control}
            name="photo"
            render={({ field }) => (
              <PhotoField
                ref={field.ref}
                label="Foto do prato"
                hint="Deitada ou de pé, ela aparece inteira."
                value={field.value}
                onChange={field.onChange}
                upload={upload}
                onBusyChange={countSending}
              />
            )}
          />
          <Field label="Nome" error={errors.name?.message} {...register("name")} />
          <TextAreaField
            label="Descrição"
            hint="O que vai no prato."
            maxLength={160}
            {...register("description")}
          />
          <Controller
            control={control}
            name="price"
            render={({ field }) => (
              <MoneyField
                {...field}
                label="Preço"
                value={field.value}
                onValueChange={field.onChange}
                error={errors.price?.message}
              />
            )}
          />
          <Controller
            control={control}
            name="promo"
            render={({ field }) => (
              <MoneyField
                {...field}
                label="Preço promocional"
                hint="Em branco, não há promoção."
                value={field.value}
                onValueChange={field.onChange}
                error={errors.promo?.message}
              />
            )}
          />
          <Controller
            control={control}
            name="category"
            render={({ field }) => (
              <SelectField
                ref={field.ref}
                name={field.name}
                onBlur={field.onBlur}
                label="Categoria"
                options={CATEGORIES}
                value={field.value}
                onValueChange={field.onChange}
                error={errors.category?.message}
              />
            )}
          />
          <Controller
            control={control}
            name="isVisible"
            render={({ field }) => (
              <Switch
                label="Aparece no cardápio"
                checked={field.value}
                onCheckedChange={field.onChange}
              />
            )}
          />
        </FormCard>

        <FormCard title="Banner e logotipo">
          <Controller
            control={control}
            name="banner"
            render={({ field }) => (
              <PhotoField
                ref={field.ref}
                label="Foto do banner"
                shape="wide"
                value={field.value}
                onChange={field.onChange}
                upload={upload}
                onBusyChange={countSending}
              />
            )}
          />
          <Controller
            control={control}
            name="logo"
            render={({ field }) => (
              <PhotoField
                ref={field.ref}
                label="Logotipo"
                shape="logo"
                value={field.value}
                onChange={field.onChange}
                upload={upload}
                onBusyChange={countSending}
              />
            )}
          />
        </FormCard>

        <FormCard
          title="Avisos e confirmação"
          description="Salvou some sozinho. Falha fica até dispensar."
        >
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="lg"
              className={wrap.button}
              onClick={() => notify.saved("Alteração salva")}
            >
              Avisar que salvou
            </Button>
            <Button
              variant="outline"
              size="lg"
              className={wrap.button}
              onClick={() =>
                notify.failed("Não salvou: Suco de laranja", {
                  onRetry: () => notify.saved("Alteração salva"),
                })
              }
            >
              Avisar que não salvou
            </Button>
            <Button
              variant="ghost"
              size="lg"
              className={`${wrap.button} text-destructive`}
              onClick={() => {
                setDeleteError(null);
                setIsAsking(true);
              }}
            >
              <Trash2 strokeWidth={1.75} aria-hidden="true" />
              Apagar categoria
            </Button>
          </div>
          <Switch
            label="Esgotado hoje"
            hint="Salva no toque, como numa lista."
            checked={isSoldOut}
            isSaving={isSwitching}
            onCheckedChange={async (checked) => {
              setIsSwitching(true);
              await wait(900);
              setIsSoldOut(checked);
              setIsSwitching(false);
              notify.saved("Alteração salva");
            }}
          />
          <Link
            href="/"
            prefetch={false}
            className="inline-flex min-h-11 w-fit items-center rounded-md font-semibold underline underline-offset-4 focus-visible:outline-2"
          >
            Ir para a loja
          </Link>
        </FormCard>

        <FormCard title="Ordem das categorias">
          <DishList
            label="Categorias"
            start={["Pratos feitos", "Lanches", "Bebidas", "Sobremesas"]}
          />
        </FormCard>

        <FormCard title="Listas dentro de listas">
          <NestedLists />
        </FormCard>

        <FormCard title="Lista comprida">
          <DishList label="Pratos" start={LONG} />
        </FormCard>
      </PanelForm>

      <ConfirmDialog
        open={isAsking}
        onOpenChange={setIsAsking}
        title="Apagar a categoria Lanches?"
        cancelLabel="Manter categoria"
        confirmLabel="Apagar categoria"
        busyLabel="Apagando…"
        isDestructive
        isBusy={isDeleting}
        error={deleteError}
        onConfirm={remove}
      >
        <p>
          Ela some do cardápio. Os pedidos antigos continuam como foram feitos.
        </p>
      </ConfirmDialog>
    </AdminPage>
  );
}
