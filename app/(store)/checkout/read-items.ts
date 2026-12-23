import "server-only";
import { readOrder } from "@/app/(store)/pedido/[id]/read-order";
import type { PublicOrderItem } from "@/types/order";

/** O carrinho pode ter mudado desde o envio que virou pedido: a loja tira dele só estes. */
export async function readItems(
  token: string,
): Promise<PublicOrderItem[] | undefined> {
  try {
    return (await readOrder(token))?.items;
  } catch {
    return undefined;
  }
}
