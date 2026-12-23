import { cleanLine } from "@/lib/utils/clean-line";
import type { Cart, CartLine } from "@/types/cart";
import type { PublicOrderItem } from "@/types/order";

type Named = { name: string; quantity: number };

/**
 * O que do carrinho já está num pedido feito. Casa pelo nome, que é o que o
 * pedido guarda; o que não casa fica no carrinho.
 */
export function findOrdered(
  lines: Pick<CartLine, "item" | "product" | "options">[],
  ordered: PublicOrderItem[],
): Cart {
  return ordered.flatMap(({ name, note, options, quantity }) => {
    const wanted = describe(name, note ?? "", options);
    const line = lines.find(
      ({ product, item, options }) =>
        describe(product.name, item.note, options) === wanted,
    );
    return line ? { ...line.item, quantity } : [];
  });
}

function describe(name: string, note: string, options: Named[]): string {
  const picks = options.map(({ name, quantity }) => `${name}*${quantity}`);
  return JSON.stringify([name, cleanLine(note), picks.sort()]);
}
