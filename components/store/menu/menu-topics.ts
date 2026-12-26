import { viewPrice } from "@/lib/catalog/price-view";
import type { SceneId } from "@/lib/scenes/scenes";
import type { Catalog, Category, Picture, Product } from "@/types/catalog";

/** O que o palco do cardápio mostra em cada escolha. */
export type MenuTopic = {
  key: string;
  title: string;
  text: string;
  sceneId: SceneId;
  /** Um prato, ou até três juntos. */
  images: Picture[];
};

export type MenuTopics = {
  all: MenuTopic;
  offers: MenuTopic;
  /** A chave é o slug da categoria. */
  categories: MenuTopic[];
};

export const INVITE = "Escolha, monte do seu jeito e peça.";

/** Loja aberta ao público antes de ter um produto. */
export const NO_MENU = "O cardápio ainda está sendo montado. Volte daqui a pouco.";

/** A descrição do cardápio para os buscadores, com o que há no cadastro. */
export function describeMenu(categories: Category[]): string {
  if (categories.length === 0) return NO_MENU;

  const names = categories.map(({ name }) => name);
  return `${new Intl.ListFormat("pt-BR").format(names)}. ${INVITE}`;
}

export function listTopics({ categories, products }: Catalog): MenuTopics {
  const offers = products.filter(
    (product) => product.isAvailable && viewPrice(product).originalCents !== null,
  );

  return {
    all: {
      key: "tudo",
      title: "Cardápio",
      text: INVITE,
      sceneId: "brasa",
      images: picturesOf(products.filter(({ isFeatured }) => isFeatured)),
    },
    offers: {
      key: "promocoes",
      title: "Promoções",
      text: "O mesmo prato, por menos.",
      sceneId: "milho",
      images: picturesOf(offers),
    },
    categories: categories.map(({ id, slug, name, description, sceneId }) => ({
      key: slug,
      title: name,
      text: endSentence(description),
      sceneId,
      images: picturesOf(
        products.filter(({ categoryId }) => categoryId === id),
      ).slice(0, 1),
    })),
  };
}

/** Um ponto no fim, a não ser que já haja um ou que não haja frase. */
function endSentence(text: string): string {
  return text.trim().replace(/[^.!?…]$/, "$&.");
}

function picturesOf(products: Product[]): Picture[] {
  return products.flatMap(({ image }) => image ?? []).slice(0, 3);
}
