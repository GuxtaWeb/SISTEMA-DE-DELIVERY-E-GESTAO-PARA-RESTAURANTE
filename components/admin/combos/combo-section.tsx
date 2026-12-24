import { Plus } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { ScenePot } from "@/components/admin/scene-field";
import { buttonVariants } from "@/components/ui/button";
import wrap from "@/components/ui/wrap.module.css";
import { formatBRL } from "@/lib/calculations/money";
import { viewPrice } from "@/lib/catalog/price-view";
import { checkCombo, toStoreProduct } from "@/lib/panel/combos";
import { promoNote } from "@/lib/panel/products";
import type { PanelCategory, PanelProduct } from "@/types/panel";

type Props = {
  products: PanelProduct[];
  categories: PanelCategory[];
  timeZone: string;
  now: Date;
};

/** A seção "Combos" da tela de promoções. */
export function ComboSection({ products, categories, timeZone, now }: Props) {
  const combos = products.filter(({ kind }) => kind === "combo");

  return (
    <section aria-labelledby="combos" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="combos" className="text-lg font-semibold">
          Combos
        </h2>
        <Link
          href="/admin/promocoes/combos/novo"
          className={buttonVariants({ size: "lg", className: wrap.button })}
        >
          <Plus strokeWidth={1.75} aria-hidden="true" />
          Novo combo
        </Link>
      </div>

      {combos.length === 0 ? (
        <p className="rounded-lg border p-4 text-pretty text-muted-foreground">
          Nenhum combo ainda. Junte produtos, como lanche e bebida, e venda por
          um preço só.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {combos.map((combo) => (
            <li key={combo.id}>
              <ComboRow
                combo={combo}
                products={products}
                categories={categories}
                timeZone={timeZone}
                now={now}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ComboRow({
  combo,
  products,
  categories,
  timeZone,
  now,
}: Props & { combo: PanelProduct }) {
  const store = toStoreProduct(combo, categories, now);
  const { cents, originalCents } = viewPrice(store);
  const { savingsCents, warnings, hasHidden } = checkCombo(
    store,
    products,
    categories,
    now,
  );
  const note = promoNote(combo, now, timeZone);
  const savings =
    savingsCents > 0
      ? `O cliente economiza ${formatBRL(savingsCents)}`
      : hasHidden
        ? null
        : "Não fica mais barato que pedir separado";

  return (
    <Link
      href={`/admin/promocoes/combos/${combo.id}`}
      className="flex items-start gap-3 rounded-lg border bg-card p-3 text-card-foreground focus-visible:outline-2"
    >
      {combo.photo ? (
        <Image
          src={combo.photo.src}
          alt=""
          width={combo.photo.width}
          height={combo.photo.height}
          sizes="4rem"
          className="size-16 shrink-0 rounded-md bg-muted object-contain"
        />
      ) : (
        <ScenePot sceneId={store.sceneId} className="w-16 shrink-0 rounded-md" />
      )}
      <span className="min-w-0 wrap-anywhere">
        <span className="block font-semibold underline underline-offset-4">
          {combo.name}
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
        {savings && <span className="block text-sm">{savings}</span>}{" "}
        {note && (
          <span className="block text-sm text-muted-foreground">{note}</span>
        )}
        {!combo.isActive && (
          <span className="block text-sm font-semibold">
            Escondido: os clientes não veem
          </span>
        )}
        {!combo.isAvailable && (
          <span className="block text-sm font-semibold">Esgotado hoje</span>
        )}
        {warnings.map((warning, index) => (
          <span key={index} className="block text-sm font-semibold">
            {warning}
          </span>
        ))}
      </span>
    </Link>
  );
}
