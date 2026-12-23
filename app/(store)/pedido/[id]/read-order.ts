import "server-only";
import type { PublicOrder } from "@/types/order";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** Null é pedido que não existe, ou endereço que nem código é. */
export async function readOrder(token: string): Promise<PublicOrder | null> {
  if (!UUID.test(token)) return null;
  // O card 5 troca esta linha pela leitura no banco (get_public_order).
  return null;
}
