"use client";

import { Plus, Trash2 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import {
  startTransition,
  useId,
  useOptimistic,
  useRef,
  useState,
} from "react";
import { ScenePot } from "@/components/admin/scene-field";
import { SortableList } from "@/components/admin/sortable-list";
import { Button, buttonVariants } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { notify } from "@/components/ui/notices";
import { Switch } from "@/components/ui/switch";
import { useCloseOnHide } from "@/components/ui/use-close-on-hide";
import wrap from "@/components/ui/wrap.module.css";
import {
  deleteSlide,
  setSlideVisible,
  sortSlides,
} from "@/app/admin/(painel)/promocoes/slide-actions";
import { orderByIds } from "@/lib/panel/categories";
import { failedChange, trySave } from "@/lib/panel/save";
import type { SlideStatus } from "@/lib/panel/slides";
import { sceneStyle } from "@/lib/scenes/scene-style";
import { scenes } from "@/lib/scenes/scenes";
import type { PanelSlide } from "@/types/panel";

type Row = PanelSlide & { isSaving?: boolean };

type Change = { ids: string[] } | { id: string; isActive: boolean };

function change(rows: Row[], next: Change): Row[] {
  if ("ids" in next) return orderByIds(rows, next.ids);
  return rows.map((row) =>
    row.id === next.id
      ? { ...row, isActive: next.isActive, isSaving: true }
      : row,
  );
}

const nameOf = (slide: PanelSlide) => slide.title.join(" ");

export function SlideList({
  slides,
  statuses,
}: {
  slides: PanelSlide[];
  statuses: Record<string, SlideStatus>;
}) {
  // Muda na hora; quando a ação termina, vale o que veio do servidor.
  const [rows, apply] = useOptimistic<Row[], Change>(slides, change);
  const [asked, setAsked] = useState<PanelSlide | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const top = useRef<HTMLDivElement>(null);
  const wasDeleted = useRef(false);
  useCloseOnHide(() => setAsked(null));

  function reorder(ids: string[]) {
    startTransition(async () => {
      apply({ ids });
      const result = await trySave(() => sortSlides(ids));
      if (!result.ok) {
        notify.failed(failedChange("A ordem não foi salva.", result.error), {
          onRetry: () => reorder(ids),
        });
      }
    });
  }

  function setVisible(id: string, name: string, isActive: boolean) {
    startTransition(async () => {
      apply({ id, isActive });
      const result = await trySave(() => setSlideVisible(id, isActive));
      if (!result.ok) {
        notify.failed(failedChange(`${name} não mudou.`, result.error), {
          onRetry: () => setVisible(id, name, isActive),
        });
      }
    });
  }

  async function remove(id: string) {
    setIsDeleting(true);
    setError(null);
    const result = await trySave(() => deleteSlide(id));
    setIsDeleting(false);
    if (!result.ok) return setError(result.error);
    wasDeleted.current = true;
    setAsked(null);
    notify.saved("Slide apagado");
  }

  return (
    // O foco vem para cá quando a linha de quem apagou some.
    <div ref={top} tabIndex={-1} className="flex flex-col gap-3">
      <Link
        href="/admin/promocoes/banner/novo"
        className={buttonVariants({
          size: "lg",
          className: `${wrap.button} w-fit`,
        })}
      >
        <Plus strokeWidth={1.75} aria-hidden="true" />
        Novo slide
      </Link>
      {rows.length === 0 ? (
        <div className="mx-auto max-w-sm py-12 text-center">
          <p className="text-lg font-semibold text-balance">
            Nenhum slide no banner.
          </p>
          <p className="mt-1 text-pretty text-muted-foreground">
            São os destaques grandes do alto da página inicial da loja.
          </p>
        </div>
      ) : (
        <>
          <p className="text-pretty text-muted-foreground">
            É nesta ordem que os slides passam na página inicial da loja.
          </p>
          <SortableList
            label="Slides do banner"
            items={rows}
            getId={(row) => row.id}
            getLabel={nameOf}
            onReorder={reorder}
            renderItem={(row) => (
              <SlideRow
                slide={row}
                status={statuses[row.id]}
                onVisibleChange={(isActive) =>
                  setVisible(row.id, nameOf(row), isActive)
                }
                onDelete={() => {
                  wasDeleted.current = false;
                  setError(null);
                  setAsked(row);
                }}
              />
            )}
          />
        </>
      )}

      <ConfirmDialog
        open={asked !== null}
        onOpenChange={(open) => !open && setAsked(null)}
        title={`Apagar o slide ${asked ? nameOf(asked) : ""}?`}
        cancelLabel="Manter slide"
        confirmLabel="Apagar slide"
        busyLabel="Apagando…"
        isDestructive
        isBusy={isDeleting}
        error={error}
        onConfirm={() => asked && remove(asked.id)}
        finalFocus={() => (wasDeleted.current ? top.current : true)}
      >
        <p>
          Ele sai da página inicial e as fotos só dele são apagadas. O produto e
          a categoria não mudam.
        </p>
      </ConfirmDialog>
    </div>
  );
}

function SlideRow({
  slide,
  status,
  onVisibleChange,
  onDelete,
}: {
  slide: Row;
  /** Falta por um instante, quando a lista muda antes das contas. */
  status?: SlideStatus;
  onVisibleChange: (isActive: boolean) => void;
  onDelete: () => void;
}) {
  const nameId = useId();
  const image = status?.image;

  return (
    // O grupo diz de qual slide é a chave.
    <div role="group" aria-labelledby={nameId}>
      <Link
        href={`/admin/promocoes/banner/${slide.id}`}
        className="flex min-h-11 items-start gap-3 rounded-md focus-visible:outline-2 max-[19rem]:flex-col"
      >
        {image ? (
          <span
            style={sceneStyle(scenes[slide.sceneId].palette)}
            className="flex w-16 shrink-0 rounded-md bg-(--scene-backdrop) p-1"
          >
            <Image
              {...image}
              alt=""
              sizes="4rem"
              className="aspect-square w-full object-contain"
            />
          </span>
        ) : (
          <ScenePot sceneId={slide.sceneId} className="w-16 shrink-0 rounded-md" />
        )}
        <span className="min-w-0 wrap-anywhere">
          <span
            id={nameId}
            className="block font-semibold underline underline-offset-4"
          >
            {nameOf(slide)}
          </span>{" "}
          <span className="block text-sm text-muted-foreground">
            {slide.eyebrow}
          </span>
        </span>
      </Link>
      {status && status.notes.length > 0 && (
        <ul className="mt-2 flex flex-col gap-1 rounded-lg border border-input p-2 text-sm font-semibold text-pretty wrap-anywhere">
          {status.notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      )}
      <Switch
        label="Aparece na loja"
        checked={slide.isActive}
        isSaving={slide.isSaving}
        onCheckedChange={onVisibleChange}
        className="mt-1"
      />
      <Button
        variant="ghost"
        size="lg"
        className={`${wrap.button} text-destructive`}
        onClick={onDelete}
      >
        <Trash2 strokeWidth={1.75} aria-hidden="true" />
        Apagar
        <span className="sr-only">: {nameOf(slide)}</span>
      </Button>
    </div>
  );
}
