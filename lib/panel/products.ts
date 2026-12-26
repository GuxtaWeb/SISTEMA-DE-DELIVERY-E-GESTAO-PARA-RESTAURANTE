import {
  isLocalDateTime,
  toLocalInput,
} from "@/lib/calculations/local-time";
import { viewPrice } from "@/lib/catalog/price-view";
import { matchesSearch, searchText } from "@/lib/catalog/search";
import { formatBRL } from "@/lib/calculations/money";
import { sceneIds } from "@/lib/scenes/scenes";
import { PRODUCT_NAME_MAX, type ProductForm } from "@/lib/validations/product";
import type { Product } from "@/types/catalog";
import type {
  PanelCategory,
  PanelOptionGroup,
  PanelProduct,
} from "@/types/panel";

/* As contas e os textos das telas de produto, sem navegador. */

export function productFormOf(
  product: PanelProduct,
  timeZone: string,
): ProductForm {
  return { ...menuFormOf(product, timeZone), groupIds: product.groupIds };
}

/** Os campos que produto e combo têm no formulário. */
export function menuFormOf(
  product: PanelProduct,
  timeZone: string,
): Omit<ProductForm, "groupIds"> {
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

/** O que a prévia lê do formulário, que pode estar pela metade. */
export type PreviewDraft = Omit<ProductForm, "priceCents"> & {
  priceCents: number | null;
  hasPromo: boolean;
};

const isPrice = (cents: number | null): cents is number =>
  cents !== null && Number.isInteger(cents) && cents > 0;

/** A foto do painel sem o caminho no bucket, como a loja a recebe. */
export const storeImage = (photo: PanelProduct["photo"]): Product["image"] =>
  photo && { src: photo.src, width: photo.width, height: photo.height };

export const storeOptionGroups = (
  ids: readonly string[],
  groups: readonly PanelOptionGroup[],
): Product["optionGroups"] =>
  ids
    .flatMap((id) => groups.find((group) => group.id === id) ?? [])
    .map(({ id, kind, name, minSelect, maxSelect, options }) => ({
      id,
      kind,
      name,
      minSelect,
      maxSelect,
      options: options.map(({ photo, ...option }) => ({
        ...option,
        image: photo,
      })),
    }));

/**
 * O produto como a loja o mostraria agora. Campo vazio ganha texto de exemplo,
 * valor que não é preço vira zero. `nowLocal` é o relógio do restaurante, ou
 * null enquanto a tela não sabe as horas.
 */
export function previewProduct(
  draft: PreviewDraft,
  {
    categories,
    groups,
    nowLocal,
  }: {
    categories: readonly PanelCategory[];
    groups: readonly PanelOptionGroup[];
    nowLocal: string | null;
  },
): Product {
  const { priceCents, promoPriceCents, promoStartsAt, promoEndsAt } = draft;
  const price = isPrice(priceCents) ? priceCents : 0;
  const isOnSale =
    nowLocal !== null &&
    draft.hasPromo &&
    isPrice(promoPriceCents) &&
    promoPriceCents < price &&
    (!promoStartsAt || promoStartsAt <= nowLocal) &&
    (!promoEndsAt || nowLocal < promoEndsAt);
  const category = categories.find(({ id }) => id === draft.categoryId);

  return {
    id: "previa",
    slug: "previa",
    categoryId: draft.categoryId,
    name: draft.name.trim() || "Nome do produto",
    description:
      draft.description.trim() || "A descrição do produto aparece aqui.",
    sceneId: draft.sceneId ?? category?.sceneId ?? sceneIds[0],
    image: storeImage(draft.photo),
    priceCents: price,
    promoPriceCents: isOnSale ? promoPriceCents : null,
    badge: draft.badge.trim() || null,
    isAvailable: draft.isAvailable,
    isFeatured: draft.isFeatured,
    isBestSeller: draft.isBestSeller,
    optionGroups: storeOptionGroups(draft.groupIds, groups),
    comboItems: [],
  };
}

/** A prévia dita em uma frase, para o leitor de tela. */
export function previewLabel(product: Product): string {
  const { cents, originalCents, isFrom } = viewPrice(product);
  const price = [
    isFrom && "a partir de ",
    originalCents !== null && `de ${formatBRL(originalCents)} por `,
    formatBRL(cents),
  ]
    .filter(Boolean)
    .join("");
  const soldOut = product.isAvailable ? "" : ", esgotado hoje";
  return `Prévia na loja: ${product.name}, ${price}${soldOut}`;
}
