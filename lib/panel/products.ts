import {
  isLocalDateTime,
  toLocalInput,
} from "@/lib/calculations/local-time";
import { matchesSearch, searchText } from "@/lib/catalog/search";
import { PRODUCT_NAME_MAX, type ProductForm } from "@/lib/validations/product";
import type { PanelCategory, PanelProduct } from "@/types/panel";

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

export type PromoState = "none" | "upcoming" | "running" | "ended";

/** A mesma regra da loja: vale do início, inclusive, até o fim, exclusive. */
export function promoState(
  product: Pick<
    PanelProduct,
    "promoPriceCents" | "promoStartsAt" | "promoEndsAt"
  >,
  now: Date,
): PromoState {
  const { promoPriceCents, promoStartsAt, promoEndsAt } = product;
  if (promoPriceCents === null) return "none";
  if (promoEndsAt && now.getTime() >= Date.parse(promoEndsAt)) return "ended";
  if (promoStartsAt && now.getTime() < Date.parse(promoStartsAt)) {
    return "upcoming";
  }
  return "running";
}

/** "24/12, 18:00" de "AAAA-MM-DDTHH:mm"; o ano só entra quando não é o atual. */
function dateText(local: string, nowLocal: string): string {
  const [date, time] = local.split("T");
  const [year, month, day] = date.split("-");
  const inYear = nowLocal.startsWith(year) ? "" : `/${year}`;
  return `${day}/${month}${inYear}, ${time}`;
}

/** A linha sobre a promoção que não está valendo, no fuso do restaurante. */
export function promoNote(
  product: PanelProduct,
  now: Date,
  timeZone: string,
): string | null {
  const state = promoState(product, now);
  if (state === "none" || state === "running") return null;

  const at = (state === "upcoming"
    ? product.promoStartsAt
    : product.promoEndsAt)!;
  const text = dateText(
    toLocalInput(at, timeZone),
    toLocalInput(now.toISOString(), timeZone),
  );
  return state === "upcoming"
    ? `Promoção começa em ${text}`
    : `Promoção terminou em ${text}`;
}

/**
 * O que a promoção do formulário vai fazer. Os textos são do `datetime-local`,
 * já no relógio do restaurante. Null quando as datas ainda não fecham.
 */
export function promoSummary(
  starts: string,
  ends: string,
  nowLocal: string,
): string | null {
  if ([starts, ends].some((date) => date && !isLocalDateTime(date))) return null;
  if (starts && ends && ends <= starts) return null;

  const from = starts && dateText(starts, nowLocal);
  const to = ends && dateText(ends, nowLocal);
  if (ends && ends <= nowLocal) {
    return `Já terminou em ${to}: os clientes veem o preço normal.`;
  }
  if (from && to) return `Vale de ${from} a ${to}`;
  if (starts > nowLocal) return `Vale a partir de ${from}, sem data para acabar`;
  return to ? `Vale agora, até ${to}` : "Vale agora, sem data para acabar";
}

export type ProductGroup = {
  category: PanelCategory;
  products: PanelProduct[];
};

/** Por categoria, na ordem delas; a que não sobra com produto não aparece. */
export function groupByCategory(
  categories: readonly PanelCategory[],
  products: readonly PanelProduct[],
  query = "",
): ProductGroup[] {
  return categories
    .map((category) => ({
      category,
      products: products.filter(
        (product) =>
          product.categoryId === category.id &&
          matchesSearch(searchText([product.name, category.name]), query),
      ),
    }))
    .filter((group) => group.products.length > 0);
}

export function foundText(count: number): string {
  if (count === 0) return "Nenhum produto encontrado";
  return count === 1
    ? "1 produto encontrado"
    : `${count} produtos encontrados`;
}

export function productSlidesGoneText(count: number): string | null {
  if (count === 0) return null;
  return count === 1
    ? "1 slide do banner que leva a ele perde o destino."
    : `${count} slides do banner que levam a ele perdem o destino.`;
}
