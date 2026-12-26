import {
  comboSavingsCents,
  separatelyCents,
  viewPrice,
} from "@/lib/catalog/price-view";
import { formatBRL } from "@/lib/calculations/money";
import { sceneIds } from "@/lib/scenes/scenes";
import type { ComboForm } from "@/lib/validations/combo";
import type { Product } from "@/types/catalog";
import type {
  PanelCategory,
  PanelOptionGroup,
  PanelProduct,
} from "@/types/panel";
import type { Cents } from "@/types/order";
import {
  menuFormOf,
  previewProduct,
  promoState,
  storeImage,
  storeOptionGroups,
  type PreviewDraft,
} from "./products";

/* As contas e os textos das telas de combo, sem navegador. */

export function comboFormOf(
  combo: PanelProduct,
  timeZone: string,
): ComboForm {
  return { ...menuFormOf(combo, timeZone), items: combo.comboItems };
}

/**
 * O produto salvo como a loja o monta num instante. Com `now` null (a tela
 * ainda não sabe as horas), nenhuma promoção vale.
 */
export function toStoreProduct(
  product: PanelProduct,
  categories: readonly PanelCategory[],
  now: Date | null,
  groups: readonly PanelOptionGroup[] = [],
): Product {
  const category = categories.find(({ id }) => id === product.categoryId);
  const isOnSale = now !== null && promoState(product, now) === "running";

  return {
    id: product.id,
    slug: product.slug,
    categoryId: product.categoryId,
    name: product.name,
    description: product.description,
    sceneId: product.sceneId ?? category?.sceneId ?? sceneIds[0],
    image: storeImage(product.photo),
    priceCents: product.priceCents,
    promoPriceCents: isOnSale ? product.promoPriceCents : null,
    badge: product.badge,
    isAvailable: product.isAvailable,
    isFeatured: product.isFeatured,
    isBestSeller: product.isBestSeller,
    optionGroups: storeOptionGroups(product.groupIds, groups),
    comboItems: product.comboItems,
  };
}

/** Como a loja: só entra o produto ativo, de categoria ativa. */
function isShown(
  product: PanelProduct,
  categories: readonly PanelCategory[],
): boolean {
  return (
    product.isActive &&
    categories.some(({ id, isActive }) => isActive && id === product.categoryId)
  );
}

/** Os produtos que a loja conhece: é deles que o combo tira nomes e preços. */
export function storeProducts(
  products: readonly PanelProduct[],
  categories: readonly PanelCategory[],
  now: Date | null,
): Product[] {
  return products
    .filter((product) => isShown(product, categories))
    .map((product) => toStoreProduct(product, categories, now));
}

export type ComboCheck = {
  /** Os itens pedidos um a um, escondidos também; null se não há conta. */
  separatelyCents: Cents | null;
  /** O que a loja mostra. */
  savingsCents: Cents;
  warnings: string[];
  isSoldOut: boolean;
  hasHidden: boolean;
};

export function checkCombo(
  combo: Product,
  products: readonly PanelProduct[],
  categories: readonly PanelCategory[],
  now: Date | null,
): ComboCheck {
  const warnings: string[] = [];
  let hasHidden = false;

  for (const { productId } of combo.comboItems) {
    const item = products.find(({ id }) => id === productId);
    if (!item) {
      warnings.push("Um produto deste combo não existe mais: tire-o e salve");
    } else if (!isShown(item, categories)) {
      hasHidden = true;
      warnings.push(
        `${item.name} está escondido: na loja o combo aparece esgotado`,
      );
    } else if (!item.isAvailable) {
      warnings.push(
        `${item.name} está com “Esgotado hoje”: na loja o combo aparece esgotado`,
      );
    }
  }

  const all = products.map((item) => toStoreProduct(item, categories, now));

  return {
    separatelyCents: combo.comboItems.length
      ? separatelyCents(combo, all)
      : null,
    savingsCents: comboSavingsCents(
      combo,
      storeProducts(products, categories, now),
    ),
    warnings,
    isSoldOut: !combo.isAvailable || warnings.length > 0,
    hasHidden,
  };
}

/** A conta do combo em uma frase; null quando não há o que somar. */
export function savingsText(
  combo: Product,
  { separatelyCents, savingsCents, hasHidden }: ComboCheck,
): string | null {
  if (separatelyCents === null) return null;
  const apart = `Separado custa ${formatBRL(separatelyCents)}`;

  if (hasHidden) {
    return `${apart}. A loja não mostra economia enquanto houver produto escondido.`;
  }
  // O preço ainda não foi escrito.
  if (viewPrice(combo).cents <= 0) return apart;
  return savingsCents > 0
    ? `${apart}; o cliente economiza ${formatBRL(savingsCents)}`
    : `${apart}. O combo não fica mais barato que pedir separado.`;
}

export type ComboPreviewDraft = Omit<PreviewDraft, "groupIds"> & {
  items: ComboForm["items"];
};

/** O combo do formulário, que pode estar pela metade, como a loja o mostraria. */
export function previewCombo(
  draft: ComboPreviewDraft,
  context: {
    categories: readonly PanelCategory[];
    nowLocal: string | null;
  },
): Product {
  const { items, ...fields } = draft;

  return {
    ...previewProduct({ ...fields, groupIds: [] }, { ...context, groups: [] }),
    name: draft.name.trim() || "Nome do combo",
    description:
      draft.description.trim() || "A descrição do combo aparece aqui.",
    comboItems: items,
  };
}
