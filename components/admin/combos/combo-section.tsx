import { Plus } from "lucide-react";
import Link from "next/link";
import { MenuLinkRow } from "@/components/admin/promotions/menu-link-row";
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
    <MenuLinkRow
      product={combo}
      sceneId={store.sceneId}
      price={{ cents, originalCents, isFrom: false }}
    >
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
    </MenuLinkRow>
  );
}
