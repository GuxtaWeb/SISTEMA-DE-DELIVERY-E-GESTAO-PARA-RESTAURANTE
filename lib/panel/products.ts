import { toLocalInput } from "@/lib/calculations/local-time";
import { PRODUCT_NAME_MAX, type ProductForm } from "@/lib/validations/product";
import type { PanelProduct } from "@/types/panel";

/* As contas e os textos das telas de produto, sem navegador. */

export function productFormOf(
  product: PanelProduct,
  timeZone: string,
): ProductForm {
  const local = (iso: string | null) =>
    iso === null ? "" : toLocalInput(iso, timeZone);

  return {
    name: product.name,
    description: product.description,
    categoryId: product.categoryId,
    photo: product.photo,
    priceCents: product.priceCents,
    promoPriceCents: product.promoPriceCents,
    promoStartsAt: local(product.promoStartsAt),
    promoEndsAt: local(product.promoEndsAt),
    badge: product.badge ?? "",
    sceneId: product.sceneId,
    isActive: product.isActive,
    isAvailable: product.isAvailable,
    isFeatured: product.isFeatured,
    isBestSeller: product.isBestSeller,
    groupIds: product.groupIds,
  };
}

/** Por que não dá para apagar, e o que fazer. */
export function inComboText(names: readonly string[]): string {
  const list = new Intl.ListFormat("pt-BR").format(names);
  const [of, from, them] =
    names.length === 1
      ? ["do combo", "do combo", "o combo"]
      : ["dos combos", "dos combos", "os combos"];
  return `Faz parte ${of} ${list}, por isso não dá para apagar. Tire-o ${from} ou apague ${them} antes.`;
}

/** "<nome> (cópia)" dentro do limite, sem partir um emoji no meio. */
export function copyName(name: string): string {
  const suffix = " (cópia)";
  const letters = Array.from(name);
  while (letters.join("").length + suffix.length > PRODUCT_NAME_MAX) {
    letters.pop();
  }
  return `${letters.join("").trimEnd()}${suffix}`;
}
