import type { Product } from "@/types/catalog";
import type { Cents } from "@/types/order";

export type PriceView = {
  cents: Cents;
  /** Preço de antes, riscado, ou null quando não há promoção. */
  originalCents: Cents | null;
  /** O tamanho muda o preço: mostrar "a partir de". */
  isFrom: boolean;
};

export function viewPrice(
  product: Pick<Product, "priceCents" | "promoPriceCents" | "optionGroups">,
): PriceView {
  const { priceCents, promoPriceCents, optionGroups } = product;
  const isOnSale = promoPriceCents !== null && promoPriceCents < priceCents;

  return {
    cents: isOnSale ? promoPriceCents : priceCents,
    originalCents: isOnSale ? priceCents : null,
    isFrom: optionGroups.some(
      ({ kind, options }) =>
        kind === "size" &&
        options.some((option) => option.priceCents !== options[0].priceCents),
    ),
  };
}

/** Quanto custam os itens pedidos um a um; null quando falta algum. */
export function separatelyCents(
  combo: Pick<Product, "comboItems">,
  products: Product[],
): Cents | null {
  let total = 0;

  for (const { productId, quantity } of combo.comboItems) {
    const product = products.find(({ id }) => id === productId);
    if (!product) return null;
    total += viewPrice(product).cents * quantity;
  }
  return total;
}

/** Quanto se economiza em relação a pedir os itens separados. */
export function comboSavingsCents(combo: Product, products: Product[]): Cents {
  const separately = separatelyCents(combo, products);
  return separately === null
    ? 0
    : Math.max(0, separately - viewPrice(combo).cents);
}
