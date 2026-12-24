import { resolveSlide } from "@/services/db/showcase-rows";
import type { Picture } from "@/types/catalog";
import type { PanelCategory, PanelProduct, PanelSlide } from "@/types/panel";
import { checkCombo, storeProducts, toStoreProduct } from "./combos";

/* O que a loja faz com cada slide, dito ao dono. Sem navegador. */

export type SlideStatus = {
  /** `to-category`: aparece, mas não leva mais ao produto. */
  state: "shown" | "to-category" | "no-destination" | "no-photo";
  /** A foto que a loja usaria. */
  image: Picture | null;
  notes: string[];
};

type Context = {
  products: readonly PanelProduct[];
  categories: readonly PanelCategory[];
  now: Date;
};

export function slideStatus(
  slide: PanelSlide,
  { products, categories, now }: Context,
): SlideStatus {
  const shown = new Map(
    storeProducts(products, categories, now).map((item) => [item.id, item]),
  );
  const active = new Map(
    categories.filter((item) => item.isActive).map((item) => [item.id, item]),
  );
  const { image, buttons } = resolveSlide(
    {
      product_id: slide.productId,
      category_id: slide.categoryId,
      primary_label: slide.primaryLabel,
      secondary_label: slide.secondaryLabel,
    },
    slide.photo,
    shown,
    active,
  );

  const product = products.find(({ id }) => id === slide.productId);
  const category = categories.find(({ id }) => id === slide.categoryId);
  const isGone = product !== undefined && !shown.has(product.id);
  // Só o slide de produto guarda o segundo texto: é por ele que se sabe.
  const wasDeleted = slide.productId === null && slide.secondaryLabel !== null;
  const cause = wasDeleted
    ? "O produto deste slide foi apagado."
    : isGone
      ? product.isActive
        ? `${product.name} está na categoria ${categories.find(({ id }) => id === product.categoryId)?.name ?? ""}, que está escondida.`
        : `${product.name} está escondido no cardápio.`
      : null;
  const notes: string[] = [];
  let state: SlideStatus["state"] = "shown";

  if (!buttons) {
    state = "no-destination";
    if (isGone) {
      notes.push(
        `${cause} Este slide não aparece na loja: mostre o produto ou escolha outro destino.`,
      );
    } else if (wasDeleted) {
      notes.push(`${cause} Este slide não aparece na loja: escolha outro destino.`);
    } else if (category && !category.isActive) {
      notes.push(
        `A categoria ${category.name} está escondida. Este slide não aparece na loja: mostre a categoria ou escolha outro destino.`,
      );
    } else {
      notes.push(
        "Este slide ficou sem destino. Ele não aparece na loja: escolha um destino.",
      );
    }
  } else if (!image) {
    state = "no-photo";
  } else if (cause) {
    state = "to-category";
    notes.push(
      wasDeleted
        ? `${cause} Na loja ele leva para a categoria ${category!.name}.`
        : `${cause} Na loja o slide leva para a categoria ${category!.name}.`,
    );
  }

  if (!image) {
    const where = product ? ` ou em ${product.name}` : "";
    notes.push(
      `Este slide não aparece na loja: falta a foto. Ponha uma foto no slide${where}.`,
    );
  }

  if (product && !isGone && image && buttons) {
    const store = toStoreProduct(product, categories, now);
    const isSoldOut =
      product.kind === "combo"
        ? checkCombo(store, products, categories, now).isSoldOut
        : !product.isAvailable;
    if (isSoldOut) {
      notes.push(
        `${product.name} aparece esgotado na loja. O slide continua aparecendo, mas não dá para pedir.`,
      );
    }
  }

  return { state, image, notes };
}

export function slideStatuses(
  slides: readonly PanelSlide[],
  context: Context,
): Record<string, SlideStatus> {
  return Object.fromEntries(
    slides.map((slide) => [slide.id, slideStatus(slide, context)]),
  );
}

/** Quantos aparecem e quantos pedem atenção, entre os ligados. */
export function slideCountsText(
  slides: readonly PanelSlide[],
  statuses: Record<string, SlideStatus>,
) {
  const on = slides.filter(({ isActive }) => isActive);
  const shown = on.filter(({ id }) =>
    ["shown", "to-category"].includes(statuses[id].state),
  ).length;
  const attention = on.filter(({ id }) => statuses[id].notes.length > 0).length;

  return {
    shown:
      shown === 0
        ? "Nenhum slide aparece na loja"
        : shown === 1
          ? "1 slide aparece na loja"
          : `${shown} slides aparecem na loja`,
    attention:
      attention === 0
        ? null
        : attention === 1
          ? "1 pede atenção"
          : `${attention} pedem atenção`,
  };
}
