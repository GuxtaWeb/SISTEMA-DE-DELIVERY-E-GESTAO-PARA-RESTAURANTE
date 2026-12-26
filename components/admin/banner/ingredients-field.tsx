"use client";

import { Images, Trash2 } from "lucide-react";
import Image from "next/image";
import { useImperativeHandle, useRef, useState, type Ref } from "react";
import { FormCard } from "@/components/admin/form";
import { PhotoField } from "@/components/admin/photo-field";
import { PanelDialog } from "@/components/admin/products/panel-dialog";
import { SortableList } from "@/components/admin/sortable-list";
import { Button } from "@/components/ui/button";
import { useCloseOnHide } from "@/components/ui/use-close-on-hide";
import wrap from "@/components/ui/wrap.module.css";
import { sendPhotoTo } from "@/lib/photos/send-photo";
import { SLOT_LIMIT } from "@/lib/showcase/ingredient-slots";
import { announce } from "@/lib/utils/announce";
import { SLIDE_INGREDIENTS_MAX, type SlideForm } from "@/lib/validations/slide";

type Piece = SlideForm["ingredients"][number];

/** O nome do arquivo de demonstração ajuda; o sorteado não diz nada. */
function nameOf({ path }: Piece): string | null {
  const file = path.split("/").pop()!.replace(/\.\w+$/, "");
  return /^[0-9a-f-]{36}$/.test(file) ? null : file;
}

/** A mesma foto pode entrar duas vezes: a chave conta qual das duas é. */
function withKeys(pieces: Piece[]) {
  return pieces.map((piece, index) => ({
    piece,
    key: `${piece.path}#${pieces.slice(0, index).filter(({ path }) => path === piece.path).length}`,
  }));
}

function Thumbnail({ piece }: { piece: Piece }) {
  return (
    <Image
      src={piece.src}
      alt=""
      width={piece.width}
      height={piece.height}
      sizes="4rem"
      className="size-16 shrink-0 rounded-md bg-muted object-contain"
    />
  );
}

export function IngredientsField({
  value,
  onAdd,
  onChange,
  library,
  error,
  onBusyChange,
  ref,
}: {
  value: Piece[];
  /** A foto enviada chega depois: quem usa junta à lista de agora. */
  onAdd: (piece: Piece) => void;
  onChange: (pieces: Piece[]) => void;
  /** As fotos que os slides já usam, uma de cada. */
  library: Piece[];
  error?: string;
  onBusyChange: (isBusy: boolean) => void;
  ref?: Ref<{ focus: () => void }>;
}) {
  const card = useRef<HTMLDivElement>(null);
  const [isPicking, setIsPicking] = useState(false);
  useCloseOnHide(() => setIsPicking(false));
  useImperativeHandle(ref, () => ({ focus: () => card.current?.focus() }));

  const rows = withKeys(value);
  const isFull = value.length >= SLIDE_INGREDIENTS_MAX;
  const label = (piece: Piece, index: number) =>
    nameOf(piece) ?? `ingrediente ${index + 1}`;
  const labelOf = (key: string) => {
    const index = rows.findIndex((row) => row.key === key);
    return label(rows[index].piece, index);
  };

  function add(piece: Piece) {
    onAdd(piece);
    announce("Ingrediente adicionado.");
  }

  return (
    <FormCard
      title="Ingredientes que voam"
      description={`Até ${SLIDE_INGREDIENTS_MAX}, do mais importante ao menos. No celular aparecem os ${SLOT_LIMIT.tall} primeiros. Use fotos recortadas, com fundo transparente.`}
    >
      {/* O foco vem para cá quando a linha ou o botão de quem usava some. */}
      <div ref={card} tabIndex={-1} className="flex flex-col gap-4">
        {rows.length === 0 ? (
          <p className="text-muted-foreground">Nenhum ingrediente.</p>
        ) : (
          <SortableList
            label="Ingredientes"
            items={rows}
            getId={(row) => row.key}
            getLabel={(row) => labelOf(row.key)}
            onReorder={(keys) =>
              onChange(
                keys.map((key) => rows.find((row) => row.key === key)!.piece),
              )
            }
            renderItem={(row) => (
              <div className="flex flex-wrap items-center gap-2">
                <Thumbnail piece={row.piece} />
                <span className="min-w-0 font-semibold wrap-anywhere">
                  {labelOf(row.key)}
                </span>
                <Button
                  variant="ghost"
                  size="lg"
                  className={`${wrap.button} text-destructive`}
                  onClick={() => {
                    announce(`${labelOf(row.key)} saiu do slide.`);
                    onChange(
                      rows.filter((other) => other !== row).map((r) => r.piece),
                    );
                    card.current?.focus();
                  }}
                >
                  <Trash2 strokeWidth={1.75} aria-hidden="true" />
                  Tirar
                  <span className="sr-only">: {labelOf(row.key)}</span>
                </Button>
              </div>
            )}
          />
        )}

        {error && (
          <p role="alert" className="text-sm font-semibold text-destructive">
            {error}
          </p>
        )}

        {isFull ? (
          <p className="text-sm text-muted-foreground">
            O slide leva até {SLIDE_INGREDIENTS_MAX} ingredientes. Tire um para
            colocar outro.
          </p>
        ) : (
          <>
            <PhotoField
              label="Enviar um ingrediente"
              value={null}
              onChange={(photo) => {
                if (photo) add({ ...photo, scale: null, rotation: null });
              }}
              upload={sendPhotoTo("banner")}
              onBusyChange={onBusyChange}
            />
            {library.length > 0 && (
              <Button
                variant="outline"
                size="lg"
                className={`${wrap.button} w-fit`}
                onClick={() => setIsPicking(true)}
              >
                <Images strokeWidth={1.75} aria-hidden="true" />
                Usar uma foto de outro slide
              </Button>
            )}
          </>
        )}
      </div>

      {isPicking && (
        <PanelDialog
          open
          onClose={() => setIsPicking(false)}
          title="Fotos de ingredientes"
        >
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-2 p-[min(1rem,4vw)]">
            {library.map((piece, index) => (
              <li key={piece.path}>
                <button
                  type="button"
                  className="flex w-full flex-col items-center gap-1 rounded-lg border p-2 wrap-anywhere focus-visible:outline-2"
                  onClick={() => {
                    add(piece);
                    setIsPicking(false);
                  }}
                >
                  <Thumbnail piece={piece} />
                  <span className="text-sm font-semibold">
                    {nameOf(piece) ?? `Foto ${index + 1}`}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </PanelDialog>
      )}
    </FormCard>
  );
}
