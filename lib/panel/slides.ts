import { resolveSlide } from "@/services/db/showcase-rows";
import type { SlideForm } from "@/lib/validations/slide";
import type { Picture } from "@/types/catalog";
import type { Slide } from "@/types/showcase";
import type { PanelCategory, PanelProduct, PanelSlide } from "@/types/panel";
import { checkCombo, storeProducts, toStoreProduct } from "./combos";
import { storeImage } from "./products";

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

export const findById = <Item extends { id: string }>(
  list: readonly Item[],
  id: string | null,
) => list.find((item) => item.id.toLowerCase() === id?.toLowerCase());

export function slideFormOf(slide: PanelSlide): SlideForm {
  // Só o slide de produto guarda o segundo texto: sem produto, ele foi apagado.
  const isProduct =
    slide.productId !== null || slide.secondaryLabel !== null;
  const [line1, line2 = ""] = slide.title;

  return {
    target: isProduct ? "product" : "category",
    productId: slide.productId ?? "",
    categoryId:
      !isProduct || slide.secondaryLabel !== null
        ? (slide.categoryId ?? "")
        : "",
    eyebrow: slide.eyebrow,
    line1,
    line2,
    description: slide.description,
    sceneId: slide.sceneId,
    photo: slide.photo,
    primaryLabel: slide.primaryLabel,
    secondaryLabel: slide.secondaryLabel ?? "",
    ingredients: slide.ingredients.map(({ photo, scale, rotation }) => ({
      ...photo,
      scale,
      rotation,
    })),
    isActive: slide.isActive,
  };
}

/** O formulário como o slide ficaria gravado, para as mesmas contas da lista. */
export function draftSlide(form: SlideForm): PanelSlide {
  const isProduct = form.target === "product";

  return {
    id: "previa",
    sceneId: form.sceneId,
    eyebrow: form.eyebrow,
    title: [form.line1, form.line2].filter((line) => line.trim()),
    description: form.description,
    photo: form.photo,
    productId: (isProduct && form.productId) || null,
    categoryId: form.categoryId || null,
    primaryLabel: form.primaryLabel,
    secondaryLabel: (isProduct && form.secondaryLabel.trim()) || null,
    ingredients: form.ingredients.map(({ scale, rotation, ...photo }) => ({
      photo,
      scale,
      rotation,
    })),
    particles: [],
    isActive: form.isActive,
  };
}

/** O slide do formulário para o Banner da loja; o que falta ganha exemplo. */
export function previewSlide(
  form: SlideForm,
  {
    products,
    particles,
  }: {
    products: readonly PanelProduct[];
    particles: PanelSlide["particles"];
  },
): Omit<Slide, "image"> & { image: Picture | null } {
  const slide = draftSlide(form);
  const product = findById(products, slide.productId);
  const second = slide.categoryId && slide.secondaryLabel;

  return {
    id: slide.id,
    sceneId: slide.sceneId,
    eyebrow: form.eyebrow.trim() || "Etiqueta",
    title: slide.title.length ? slide.title : ["Título do slide"],
    description:
      form.description.trim() || "A descrição do slide aparece aqui.",
    image: storeImage(form.photo ?? product?.photo ?? null),
    ingredients: slide.ingredients.map(({ photo, scale, rotation }) => ({
      image: storeImage(photo)!,
      ...(scale !== null && { scale }),
      ...(rotation !== null && { rotation }),
    })),
    particles: particles.map((photo) => storeImage(photo)!),
    primary: { label: form.primaryLabel.trim() || "Botão principal", href: "#" },
    secondary: second ? { label: second, href: "#" } : null,
  };
}

export function slideStatus(
  slide: PanelSlide,
  { products, categories, now }: Context,
): SlideStatus {
  const shown = new Map(
    storeProducts(products, categories, now).map((item) => [item.id, item]),
  );
  // A loja só tem a categoria com produto à vista: sem ele, o slide não leva a nada.
  const used = new Set([...shown.values()].map(({ categoryId }) => categoryId));
  const active = new Map(
    categories
      .filter(({ id, isActive }) => isActive && used.has(id))
      .map((item) => [item.id, item]),
  );
  const { image, buttons } = resolveSlide(
    {
      // O Postgres aceita o uuid em maiúsculas: aqui também vale.
      product_id: slide.productId?.toLowerCase() ?? null,
      category_id: slide.categoryId?.toLowerCase() ?? null,
      primary_label: slide.primaryLabel,
      secondary_label: slide.secondaryLabel,
    },
    slide.photo,
    shown,
    active,
  );

  const product = findById(products, slide.productId);
  const category = findById(categories, slide.categoryId);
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
    } else if (category) {
      notes.push(
        `A categoria ${category.name} não tem produto que apareça na loja. Este slide também não aparece: ponha um produto nela ou escolha outro destino.`,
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
