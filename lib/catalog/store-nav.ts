import { hasDelivery } from "@/lib/calculations/delivery";
import type { Catalog } from "@/types/catalog";
import type { Fulfillment } from "@/types/restaurant";
import { viewPrice } from "./price-view";

export type StoreNav = {
  /** Os caminhos da loja, na ordem do cabeçalho e do rodapé. */
  links: { href: string; label: string }[];
  /** Falso na loja que ainda não tem produto. */
  hasMenu: boolean;
};

const MENU = { href: "/cardapio", label: "Cardápio" };

/** O menu só anuncia o que a loja faz: sem região ativa, não há entrega. */
function visitLink({ delivery, acceptsPickup }: Partial<Fulfillment>) {
  const label =
    delivery && hasDelivery(delivery)
      ? "Entrega e horários"
      : acceptsPickup
        ? "Retirada e horários"
        : "Horários";
  return { href: "/#entrega", label };
}

/** Para quando não dá para ler o cardápio, ou nem a loja. */
export function plainNav(fulfillment: Partial<Fulfillment> = {}): StoreNav {
  return { links: [MENU, visitLink(fulfillment)], hasMenu: true };
}

/** Promoções e Combos só entram quando há o que mostrar neles. */
export function storeNav(
  { categories, products }: Catalog,
  fulfillment: Fulfillment,
): StoreNav {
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
      visitLink(fulfillment),
    ],
    hasMenu: products.length > 0,
  };
}
