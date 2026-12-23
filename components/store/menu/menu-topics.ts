import { viewPrice } from "@/lib/catalog/price-view";
import type { SceneId } from "@/lib/scenes/scenes";
import type { Catalog, Picture, Product } from "@/types/catalog";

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

export function listTopics({ categories, products }: Catalog): MenuTopics {
  const offers = products.filter(
    (product) => product.isAvailable && viewPrice(product).originalCents !== null,
  );

  return {
    all: {
      key: "tudo",
      title: "Cardápio",
      text: "Escolha, monte do seu jeito e peça.",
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
      text: `${description}.`,
      sceneId,
      images: picturesOf(
        products.filter(({ categoryId }) => categoryId === id),
      ).slice(0, 1),
    })),
  };
}

function picturesOf(products: Product[]): Picture[] {
  return products.flatMap(({ image }) => image ?? []).slice(0, 3);
}
