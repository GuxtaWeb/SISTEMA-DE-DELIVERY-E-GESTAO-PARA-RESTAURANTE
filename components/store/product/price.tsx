import { formatBRL } from "@/lib/calculations/money";
import { viewPrice } from "@/lib/catalog/price-view";
import type { Product } from "@/types/catalog";

type Props = {
  product: Pick<Product, "priceCents" | "promoPriceCents" | "optionGroups">;
  className?: string;
};

export function Price({ product, className = "" }: Props) {
  const { cents, originalCents, isFrom } = viewPrice(product);

  return (
    <p
      className={`flex flex-wrap items-baseline gap-x-2 tabular-nums ${className}`}
    >
      {isFrom && (
        <span className="text-[0.8em] font-normal text-current/75">
          a partir de
        </span>
      )}
      {originalCents !== null && (
        <>
          <span className="sr-only">De</span>
          <s className="text-[0.85em] font-normal text-current/75">
            {formatBRL(originalCents)}
          </s>
          <span className="sr-only">por</span>
        </>
      )}
      <span className="font-bold">{formatBRL(cents)}</span>
    </p>
  );
}
