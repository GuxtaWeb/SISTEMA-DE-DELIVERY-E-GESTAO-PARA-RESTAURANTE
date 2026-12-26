import type { PanelCategory, PanelProduct } from "@/types/panel";
import { checkCombo, toStoreProduct } from "./combos";
import { promoState } from "./products";

/* A lista de promoções do painel, sem navegador. */

/** Sem data (`null`) fica depois de qualquer data. */
const at = (iso: string | null) => (iso === null ? Infinity : Date.parse(iso));

export function groupPromotions(
  products: readonly PanelProduct[],
  now: Date,
) {
  const of = (state: ReturnType<typeof promoState>) =>
    products.filter((product) => promoState(product, now) === state);

  return {
    running: of("running").sort(
      (a, b) => at(a.promoEndsAt) - at(b.promoEndsAt) || 0,
    ),
    upcoming: of("upcoming").sort(
      (a, b) => at(a.promoStartsAt) - at(b.promoStartsAt),
    ),
    ended: of("ended").sort((a, b) => at(b.promoEndsAt) - at(a.promoEndsAt)),
  };
}

/** Por que o cliente não vê, ou não consegue pedir, o que está em promoção. */
export function promotionWarnings(
  product: PanelProduct,
  {
    products,
    categories,
    now,
  }: {
    products: readonly PanelProduct[];
    categories: readonly PanelCategory[];
    now: Date;
  },
): string[] {
  const warnings: string[] = [];
  const category = categories.find(({ id }) => id === product.categoryId);

  if (!product.isActive) warnings.push("Escondido: os clientes não veem");
  else if (!category?.isActive) {
    warnings.push("Categoria escondida: os clientes não veem");
  }

  if (!product.isAvailable) warnings.push("Esgotado hoje");
  else if (
    product.kind === "combo" &&
    checkCombo(
      toStoreProduct(product, categories, now),
      products,
      categories,
      now,
    ).isSoldOut
  ) {
    warnings.push("Aparece esgotado na loja por causa de um produto dele");
  }
  return warnings;
}
