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

/** A descrição do cardápio para os buscadores, com o que há no cadastro. */
export function describeMenu(categories: Category[]): string {
  // Dentro da frase, só o primeiro nome começa com maiúscula.
  const names = categories.map(({ name }, index) =>
    index === 0 ? name : name.charAt(0).toLocaleLowerCase("pt-BR") + name.slice(1),
  );
  if (names.length === 0) return INVITE;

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
      // Sem descrição, não sobra um ponto solto.
      text: description.trim() && `${description.trim()}.`,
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
