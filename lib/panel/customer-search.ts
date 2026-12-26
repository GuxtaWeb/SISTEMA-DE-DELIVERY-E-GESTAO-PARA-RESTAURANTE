import { SessionLostError } from "@/lib/orders/feed";
import type { CustomerList } from "@/types/customer";
import { pageCount } from "./customer-text";
import type { CustomerQuery } from "./load-customers";

const TYPING_MS = 300;
const DEADLINE_MS = 12_000;

export type CustomerSearchState = {
  list: CustomerList;
  /** A busca que trouxe a lista da tela. */
  shown: CustomerQuery;
  /** A que a pessoa quer ver. */
  wanted: CustomerQuery;
  status: "idle" | "loading" | "failed";
};

/** A busca da lista: uma de cada vez, e resposta velha nunca cobre a nova. */
export function createCustomerSearch({
  initial,
  load,
  onLost,
}: {
  initial: CustomerList;
  load: (query: CustomerQuery, signal: AbortSignal) => Promise<CustomerList>;
  onLost: () => void;
}) {
  const first = { search: "", page: 1 };
  let state: CustomerSearchState = {
    list: initial,
    shown: first,
    wanted: first,
    status: "idle",
  };
  const listeners = new Set<() => void>();
  let typing: ReturnType<typeof setTimeout> | undefined;
  let current: AbortController | null = null;
  let wasPaused = false;

  function set(next: Partial<CustomerSearchState>) {
    state = { ...state, ...next };
    listeners.forEach((listener) => listener());
  }

  function cancel() {
    clearTimeout(typing);
    current?.abort();
    current = null;
  }

  async function run(wanted: CustomerQuery) {
    cancel();
    const controller = new AbortController();
    current = controller;
    set({ wanted, status: "loading" });
    const deadline = setTimeout(() => controller.abort(), DEADLINE_MS);
    try {
      const list = await load(wanted, controller.signal);
      if (current !== controller) return;
      const last = pageCount(list.total);
      // A página pedida ficou além do fim.
      if (list.customers.length === 0 && wanted.page > last) {
        void run({ ...wanted, page: last });
        return;
      }
      set({ list, shown: wanted, status: "idle" });
    } catch (error) {
      if (current !== controller) return;
      if (error instanceof SessionLostError) onLost();
      else set({ status: "failed" });
    } finally {
      clearTimeout(deadline);
    }
  }

  return {
    get: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    type(text: string) {
      const search = text.trim();
      cancel();
      if (search === state.shown.search && state.status !== "failed") {
        set({ wanted: state.shown, status: "idle" });
        return;
      }
      const wanted = { search, page: 1 };
      set({ wanted, status: "loading" });
      typing = setTimeout(() => void run(wanted), TYPING_MS);
    },
    submit(text: string) {
      const search = text.trim();
      const page = search === state.wanted.search ? state.wanted.page : 1;
      void run({ search, page });
    },
    goTo(page: number) {
      void run({ search: state.wanted.search, page });
    },
    retry() {
      void run(state.wanted);
    },
    pause() {
      cancel();
      wasPaused = true;
    },
    /** A tela guardada pelo Next voltou: a lista pode estar velha. */
    resume() {
      if (wasPaused) void run(state.wanted);
      wasPaused = false;
    },
  };
}
