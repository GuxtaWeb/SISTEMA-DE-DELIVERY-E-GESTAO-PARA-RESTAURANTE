import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { ScenePot } from "@/components/admin/scene-field";
import { formatBRL } from "@/lib/calculations/money";
import type { PriceView } from "@/lib/catalog/price-view";
import type { SceneId } from "@/lib/scenes/scenes";
import type { PanelProduct } from "@/types/panel";

/** A linha de um produto ou combo que leva ao editor dele. */
export function MenuLinkRow({
  product: { id, kind, name, photo },
  sceneId,
  price: { cents, originalCents },
  children,
}: {
  product: PanelProduct;
  /** A cena que a loja usa: a dele ou a da categoria. */
  sceneId: SceneId;
  price: PriceView;
  /** As linhas abaixo do preço. */
  children: ReactNode;
}) {
  return (
    <Link
      href={
        kind === "simple"
          ? `/admin/produtos/${id}`
          : `/admin/promocoes/combos/${id}`
      }
      className="flex items-start gap-3 rounded-lg border bg-card p-3 text-card-foreground focus-visible:outline-2 max-[19rem]:flex-col"
    >
      {photo ? (
        <Image
          src={photo.src}
          alt=""
          width={photo.width}
          height={photo.height}
          sizes="4rem"
          className="size-16 shrink-0 rounded-md bg-muted object-contain"
        />
      ) : (
        <ScenePot sceneId={sceneId} className="w-16 shrink-0 rounded-md" />
      )}
      <span className="min-w-0 wrap-anywhere">
        <span className="block font-semibold underline underline-offset-4">
          {name}
        </span>{" "}
        <span className="block">
          {originalCents !== null && (
            <>
              <s className="text-muted-foreground">
                <span className="sr-only">De </span>
                {formatBRL(originalCents)}
              </s>{" "}
              <span className="sr-only">por </span>
            </>
          )}
          <span className="font-semibold">{formatBRL(cents)}</span>
        </span>{" "}
        {children}
      </span>
    </Link>
  );
}
