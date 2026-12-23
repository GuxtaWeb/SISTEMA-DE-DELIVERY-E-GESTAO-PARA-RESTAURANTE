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

export function watch(orders: AdminOrder[]): Arrivals {
  return {
    orders,
    known: new Set(orders.map(({ id }) => id)),
    fresh: [],
    batch: [],
  };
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
