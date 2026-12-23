import { priceLine, priceOrder } from "@/lib/calculations/order-totals";
import { selectionFits } from "@/lib/catalog/selection";
import type {
  Cart,
  CartItem,
  CartLine,
  CartOptionView,
  ChosenOption,
} from "@/types/cart";
import type { Product } from "@/types/catalog";
import type { Cents, OrderTotals, PricedLine } from "@/types/order";
import { itemKey } from "./cart";

/** Casa o carrinho com o cardápio de agora: nome, preço e disponibilidade. */
export function toCartLines(cart: Cart, products: Product[]): CartLine[] {
  return cart.flatMap((item, position) => {
    const product = products.find(({ id }) => id === item.productId);
    if (!product) return [];

    const options = viewOptions(product, item.options);
    return {
      key: itemKey(item),
      position,
      item,
      product,
      options,
      problem: findProblem(product, item),
      totals: priceLine(toPricedLine(product, options, item.quantity)),
    };
  });
}

/** O que a pessoa vai pagar. Item que não dá para pedir fica fora da conta. */
export function priceCart(
  lines: CartLine[],
  deliveryFeeCents: Cents,
): OrderTotals {
  const priced = lines
    .filter(({ problem }) => problem === null)
    .map(({ product, options, item }) =>
      toPricedLine(product, options, item.quantity),
    );
  return priceOrder(priced, deliveryFeeCents);
}

export function toPricedLine(
  product: Product,
  options: CartOptionView[],
  quantity: number,
): PricedLine {
  return {
    unitPriceCents: product.priceCents,
    promoPriceCents: product.promoPriceCents,
    options,
    quantity,
  };
}

/** Na ordem do cardápio, e não na ordem dos toques. */
export function viewOptions(
  product: Product,
  chosen: ChosenOption[],
): CartOptionView[] {
  return product.optionGroups.flatMap((group) =>
    group.options.flatMap(({ id, name, priceCents }) => {
      const quantity = chosen.find(({ optionId }) => optionId === id)?.quantity;
      return quantity
        ? { id, name, kind: group.kind, priceCents, quantity }
        : [];
    }),
  );
}

/** "Grande, 2 × Bacon, Sem cebola roxa". */
export function describeOptions(
  options: Pick<CartOptionView, "name" | "quantity">[],
): string {
  return options
    .map(({ name, quantity }) => (quantity > 1 ? `${quantity} × ${name}` : name))
    .join(", ");
}

function findProblem(product: Product, item: CartItem): CartLine["problem"] {
  if (!product.isAvailable) return "unavailable";
  return selectionFits(product.optionGroups, item.options)
    ? null
    : "options_changed";
}
