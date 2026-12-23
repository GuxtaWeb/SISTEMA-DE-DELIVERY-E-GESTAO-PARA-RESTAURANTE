import { viewPrice } from "@/lib/catalog/price-view";
import type { Product } from "@/types/catalog";

type Props = {
  product: Pick<
    Product,
    "badge" | "isAvailable" | "priceCents" | "promoPriceCents" | "optionGroups"
  >;
};

/** Uma etiqueta só, a que mais importa: acabou, promoção ou o selo do dono. */
export function ProductTag({ product }: Props) {
  const label = !product.isAvailable
    ? "Indisponível"
    : viewPrice(product).originalCents !== null
      ? "Promoção"
      : product.badge;
  if (!label) return null;

  return (
    <p
      data-off={!product.isAvailable || undefined}
      className="w-fit rounded-full bg-foreground px-2.5 py-1 text-xs font-semibold whitespace-nowrap text-background data-off:bg-muted data-off:text-muted-foreground"
    >
      {label}
    </p>
  );
}
