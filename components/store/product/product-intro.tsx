import { LeaderLine } from "@/components/store/leader-line";
import { formatBRL } from "@/lib/calculations/money";
import { comboSavingsCents, viewPrice } from "@/lib/catalog/price-view";
import type { Product } from "@/types/catalog";
import { Price } from "./price";
import { ProductTag } from "./product-tag";

type Props = { product: Product; products: Product[] };

/** Topo da comanda: preço, etiqueta e, no combo, o que está incluído. */
export function ProductIntro({ product, products }: Props) {
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <Price product={product} className="text-[1.75rem]/tight" />
        <ProductTag product={product} />
      </div>
      {product.comboItems.length > 0 && (
        <ComboItems combo={product} products={products} />
      )}
    </>
  );
}

function ComboItems({
  combo,
  products,
}: {
  combo: Product;
  products: Product[];
}) {
  const savingsCents = comboSavingsCents(combo, products);
  const items = combo.comboItems.flatMap(({ productId, quantity }) => {
    const item = products.find(({ id }) => id === productId);
    return item ? { item, quantity } : [];
  });

  return (
    <div className="mt-5 rounded-2xl bg-muted px-5 py-4">
      <h2 className="mb-2 font-bold">Vem no combo</h2>
      <ul className="space-y-1.5">
        {items.map(({ item, quantity }) => (
          <li key={item.id}>
            <LeaderLine
              label={
                <span>
                  {quantity} × {item.name}
                </span>
              }
              value={formatBRL(viewPrice(item).cents * quantity)}
            />
          </li>
        ))}
      </ul>
      {savingsCents > 0 && (
        <p className="mt-3 border-t border-dashed border-foreground/25 pt-3 font-semibold text-primary">
          {formatBRL(savingsCents)} a menos que separado
        </p>
      )}
    </div>
  );
}
