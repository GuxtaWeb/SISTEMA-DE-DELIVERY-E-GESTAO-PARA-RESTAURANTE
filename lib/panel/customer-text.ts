import { CUSTOMERS_PER_PAGE } from "@/lib/validations/customers";
import { countText } from "@/lib/utils/count";
import { maskCep } from "@/lib/utils/masks";
import type { Address } from "@/types/checkout";

export function orderCountText(count: number): string {
  if (count === 0) return "Nenhum pedido";
  return count === 1 ? "1 pedido" : `${countText(count)} pedidos`;
}

/** "24/12/2026", no fuso do restaurante. */
export function formatDay(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(Date.parse(iso));
}

export const pageCount = (total: number) =>
  Math.max(1, Math.ceil(total / CUSTOMERS_PER_PAGE));

/** O que se diz depois de buscar ou de trocar de página. */
export function foundText(total: number, search: string, page: number): string {
  if (total === 0) return search ? "Nenhum cliente achado." : "";
  const noun = total === 1 ? "cliente" : "clientes";
  const found = search ? (total === 1 ? " achado" : " achados") : "";
  const pages = pageCount(total);
  const where =
    pages > 1 ? `, página ${countText(page)} de ${countText(pages)}` : "";
  return `${countText(total)} ${noun}${found}${where}`;
}

export function addressText(address: Address): string {
  const { street, number, complement, neighborhood, reference } = address;
  const line = [street, number, complement, neighborhood]
    .filter(Boolean)
    .join(", ");
  const full = `${line}, CEP ${maskCep(address.cep)}`;
  return reference ? `${full}. Referência: ${reference}` : full;
}

export const ERASE_NO_ANSWER =
  "A resposta não chegou, e não deu para saber se os dados foram apagados. Confira a internet e tente de novo.";

/** Por que o banco recusou apagar os dados: há pedido que ainda precisa deles. */
export function openOrdersText(numbers: number[]): string {
  const list = new Intl.ListFormat("pt-BR").format(numbers.map(String));
  return numbers.length === 1
    ? `O pedido ${list} está em andamento. Conclua ou cancele esse pedido antes de apagar.`
    : `Os pedidos ${list} estão em andamento. Conclua ou cancele esses pedidos antes de apagar.`;
}
