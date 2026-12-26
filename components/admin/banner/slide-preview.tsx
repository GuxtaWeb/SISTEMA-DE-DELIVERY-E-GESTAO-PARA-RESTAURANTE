"use client";

import { RotateCcw } from "lucide-react";
import dynamic from "next/dynamic";
import { useState } from "react";
import { FormCard } from "@/components/admin/form";
import { Button } from "@/components/ui/button";
import wrap from "@/components/ui/wrap.module.css";
import { useReducedMotion } from "@/hooks/use-media-query";
import type { previewSlide } from "@/lib/panel/slides";

// O banner da loja, com as animações dele, só chega para quem abre o editor.
const Banner = dynamic(
  () => import("@/components/store/banner/banner").then((mod) => mod.Banner),
  {
    ssr: false,
    loading: () => <span className="block h-full bg-muted" />,
  },
);

/** Um ponto transparente, para o palco sem foto nenhuma. */
const NO_PHOTO = {
  src: "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7",
  width: 1,
  height: 1,
};

/** O slide como passa no celular. Só para olhar. */
export function SlidePreview({
  slide,
}: {
  slide: ReturnType<typeof previewSlide>;
}) {
  const [replay, setReplay] = useState(0);
  const isStill = useReducedMotion();
  const { image, eyebrow, title, description, primary, secondary } = slide;
  const buttons = [primary.label, secondary?.label].filter(Boolean);
  const label = [
    `Prévia do slide: ${eyebrow}`,
    title.join(" "),
    description,
    `${buttons.length === 1 ? "Botão" : "Botões"}: ${buttons.join(" e ")}`,
    image ? "Com foto" : "Sem foto",
  ].join(". ");

  return (
    <FormCard title="Como sai na loja">
      {!image && (
        <p className="font-semibold text-pretty">
          Ainda sem foto: envie uma ou escolha um produto que tenha.
        </p>
      )}
      {/*
        Inerte: setas, arrasto e botões da prévia não mexem na página nem pegam
        o foco.
      */}
      <div role="img" aria-label={label}>
        <div
          inert
          className="mx-auto aspect-9/16 w-full max-w-90 overflow-hidden rounded-xl"
        >
          <Banner
            // A cena nova ou o pedido de rever montam o palco outra vez.
            key={`${slide.sceneId}-${replay}`}
            slides={[{ ...slide, image: image ?? NO_PHOTO }]}
            heightClass="h-full"
          />
        </div>
      </div>
      {isStill ? (
        <p className="text-sm text-pretty text-muted-foreground">
          Seu aparelho pede menos movimento: a prévia fica parada.
        </p>
      ) : (
        <Button
          variant="outline"
          size="lg"
          className={`${wrap.button} w-fit`}
          onClick={() => setReplay((count) => count + 1)}
        >
          <RotateCcw strokeWidth={1.75} aria-hidden="true" />
          Ver a animação de novo
        </Button>
      )}
    </FormCard>
  );
}
