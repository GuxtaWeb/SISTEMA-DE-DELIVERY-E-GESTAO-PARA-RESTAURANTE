/*
 * A mudança pedida e ainda sem resposta, guardada na aba para sobreviver à ida à
 * entrada, a recarregar e a uma queda. Sem dado pessoal: id, número e destino.
 */
import type { AdminOrder, OrderStatus, PaymentStatus } from "@/types/order";
import { paymentLabel } from "./payment";
import { statusText } from "./status";

export type Unsaved = { id: string; number: number } & (
  | { kind: "status"; to: OrderStatus }
  | { kind: "payment"; to: PaymentStatus }
);

const KEY = "pedidos:sem-resposta";

function read(): Unsaved[] {
  try {
    const list: unknown = JSON.parse(sessionStorage.getItem(KEY) ?? "[]");
    return Array.isArray(list) ? list.filter(isUnsaved) : [];
  } catch {
    return [];
  }
}

const isUnsaved = (value: Unsaved) =>
  typeof value?.id === "string" &&
  Number.isInteger(value.number) &&
  (value.kind === "status"
    ? Boolean(statusText(value.to))
    : value.to === "paid" || value.to === "pending");

function write(list: Unsaved[]) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    // Sem armazenamento, fica só o aviso na tela.
  }
}

function forget(id: string) {
  const list = read();
  const rest = list.filter((each) => each.id !== id);
  if (rest.length < list.length) write(rest);
}

export const unsavedStore = {
  read,
  forget,
  keep(entry: Unsaved) {
    write([...read().filter(({ id }) => id !== entry.id), entry]);
  },
};

/** Null quando o pedido já está no destino: não há o que avisar. */
export function unsavedText(
  { kind, to }: Unsaved,
  order: AdminOrder | undefined,
): string | null {
  const current = kind === "status" ? order?.status : order?.paymentStatus;
  if (current === to) return null;

  if (kind === "status") {
    const now = order ? ` Agora está em: ${statusText(order.status)}.` : "";
    return `Não deu para confirmar a mudança para ${statusText(to)}.${now}`;
  }
  const now = order ? ` Agora está: ${paymentLabel(order.paymentStatus)}.` : "";
  return `Não deu para confirmar a mudança do pagamento para ${paymentLabel(to)}.${now}`;
}
