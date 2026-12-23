import type { Cart, CartItem } from "@/types/cart";
import type { Product } from "@/types/catalog";

/** Mais que isso costuma ser dedo preso no botão. Encomenda grande é por telefone. */
export const MAX_QUANTITY = 20;
export const MAX_NOTE_LENGTH = 140;

/** Duas linhas com a mesma chave são o mesmo pedido e se somam. */
export function itemKey({ productId, options, note }: CartItem): string {
  const picks = options
    .map(({ optionId, quantity }) => `${optionId}*${quantity}`)
    .sort();
  return [productId, ...picks, note.trim()].join("|");
}

export function addItem(cart: Cart, item: CartItem): Cart {
  const key = itemKey(item);
  const same = cart.find((current) => itemKey(current) === key);
  if (!same) return [...cart, item];
  return setQuantity(cart, key, same.quantity + item.quantity);
}

/** Salva a edição de uma linha. Se ela ficar igual a outra, as duas se juntam. */
export function replaceItem(cart: Cart, key: string, item: CartItem): Cart {
  const index = cart.findIndex((current) => itemKey(current) === key);
  if (index < 0) return addItem(cart, item);

  const newKey = itemKey(item);
  const twin = cart.find(
    (current, position) => position !== index && itemKey(current) === newKey,
  );
  const quantity = clamp(item.quantity + (twin?.quantity ?? 0));

  return cart
    .map((current, position) =>
      position === index ? { ...item, quantity } : current,
    )
    .filter((current) => current !== twin);
}

export function setQuantity(cart: Cart, key: string, quantity: number): Cart {
  if (quantity <= 0) return removeItem(cart, key);
  return cart.map((item) =>
    itemKey(item) === key ? { ...item, quantity: clamp(quantity) } : item,
  );
}

export function removeItem(cart: Cart, key: string): Cart {
  return cart.filter((item) => itemKey(item) !== key);
}

/** Tira só o que virou pedido: o que entrou depois, em outra aba, fica. */
export function removeOrdered(cart: Cart, ordered: Cart): Cart {
  const left = new Map<string, number>();
  for (const item of ordered) {
    const key = itemKey(item);
    left.set(key, (left.get(key) ?? 0) + item.quantity);
  }
  return cart.flatMap((item) => {
    const key = itemKey(item);
    const taken = Math.min(left.get(key) ?? 0, item.quantity);
    if (taken === 0) return item;
    left.set(key, left.get(key)! - taken);
    return taken < item.quantity
      ? { ...item, quantity: item.quantity - taken }
      : [];
  });
}

/** Sem nada a tirar, devolve o mesmo carrinho: quem chama compara e não grava. */
export function removeMissing(
  cart: Cart,
  products: Pick<Product, "id">[],
): Cart {
  const listed = new Set(products.map(({ id }) => id));
  const kept = cart.filter(({ productId }) => listed.has(productId));
  return kept.length === cart.length ? cart : kept;
}

/**
 * O item que o endereço manda editar: `/produto/x-tacho?item=2`. Confere o
 * produto porque o carrinho pode ter mudado em outra aba.
 */
export function findToEdit(
  cart: Cart,
  position: string | null,
  productId: string,
): CartItem | null {
  const item = position ? cart[Number(position)] : undefined;
  return item?.productId === productId ? item : null;
}

export function countItems(cart: Cart): number {
  return cart.reduce((total, item) => total + item.quantity, 0);
}

function clamp(quantity: number): number {
  return Math.min(quantity, MAX_QUANTITY);
}
