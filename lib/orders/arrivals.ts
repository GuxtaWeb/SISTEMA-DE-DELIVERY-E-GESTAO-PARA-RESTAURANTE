import type { AdminOrder } from "@/types/order";

export type Arrivals = {
  orders: AdminOrder[];
  /** Todos os já vistos desde que a tela abriu. */
  known: ReadonlySet<string>;
  /** Novos ainda não abertos nem dispensados. */
  fresh: string[];
  /** Os que chegaram na última atualização: um aviso para todos. */
  batch: AdminOrder[];
};

/**
 * O que está ao abrir já foi visto, menos o que aguarda com número acima de
 * `seenUpTo`: chegou enquanto a tela não estava aberta.
 */
export function watch(
  orders: AdminOrder[],
  seenUpTo: number | null = null,
): Arrivals {
  const batch = orders.filter(
    ({ number, status }) =>
      status === "pending" && seenUpTo !== null && number > seenUpTo,
  );
  return {
    orders,
    known: new Set(orders.map(({ id }) => id)),
    fresh: batch.map(({ id }) => id),
    batch,
  };
}

const SEEN_KEY = "pedidos:ultimo-numero";

/** O maior número da última lista recebida neste aparelho; zero se só viu vazia. */
export function readSeenUpTo(): number | null {
  try {
    const value = Number.parseInt(localStorage.getItem(SEEN_KEY) ?? "", 10);
    return value >= 0 ? value : null;
  } catch {
    return null;
  }
}

export function saveSeenUpTo(orders: AdminOrder[]) {
  // Lista vazia não apaga o que já se viu, mas conta como primeira visita.
  if (orders.length === 0 && readSeenUpTo() !== null) return;
  try {
    const last = Math.max(0, ...orders.map(({ number }) => number));
    localStorage.setItem(SEEN_KEY, String(last));
  } catch {
    // Sem armazenamento, o próximo a abrir toma tudo como visto.
  }
}

export function receive(state: Arrivals, orders: AdminOrder[]): Arrivals {
  const batch = orders.filter(
    ({ id, status }) => status === "pending" && !state.known.has(id),
  );
  return {
    orders,
    known: new Set([...state.known, ...orders.map(({ id }) => id)]),
    fresh: [...state.fresh, ...batch.map(({ id }) => id)],
    batch,
  };
}

/** Sem lista, dispensa todos. */
export function dismiss(state: Arrivals, ids = state.fresh): Arrivals {
  return { ...state, fresh: state.fresh.filter((id) => !ids.includes(id)) };
}

/** Apaga os pedidos da memória sem esquecer quais já foram vistos. */
export function forgetOrders(state: Arrivals): Arrivals {
  return { ...state, orders: [], batch: [] };
}
