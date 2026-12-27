import type { Catalog } from "@/types/catalog";
import { viewPrice } from "./price-view";

export type StoreNav = {
  /** Os caminhos da loja, na ordem do cabeçalho e do rodapé. */
  links: { href: string; label: string }[];
  /** Falso na loja que ainda não tem produto. */
  hasMenu: boolean;
};

const MENU = { href: "/cardapio", label: "Cardápio" };
const VISIT = { href: "/#entrega", label: "Entrega e horários" };

/** O que vale em qualquer loja, para quando não dá para ler o cardápio. */
export const plainNav: StoreNav = { links: [MENU, VISIT], hasMenu: true };

/** Promoções e Combos só entram quando há o que mostrar neles. */
export function storeNav({ categories, products }: Catalog): StoreNav {
  const combo = products.find(
    ({ comboItems, isAvailable }) => comboItems.length > 0 && isAvailable,
  );
  // O restaurante dá o nome que quiser à categoria dos combos.
  const comboHome = categories.find(({ id }) => id === combo?.categoryId);

  const hasOffer = products.some(
    (product) =>
      product.isAvailable && viewPrice(product).originalCents !== null,
  );

  return {
    links: [
      MENU,
      ...(hasOffer
        ? [{ href: "/cardapio?promocoes=1", label: "Promoções" }]
        : []),
      ...(comboHome
        ? [{ href: `/cardapio?categoria=${comboHome.slug}`, label: "Combos" }]
        : []),
      VISIT,
    ],
    hasMenu: products.length > 0,
  };
}
