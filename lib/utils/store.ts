export type Store<T> = {
  get: () => T;
  set: (next: T) => void;
  subscribe: (listener: () => void) => () => void;
};

/**
 * Um valor compartilhado entre componentes, no formato que o
 * useSyncExternalStore pede. Evita um provedor em volta da loja inteira.
 */
export function createStore<T>(createInitial: () => T): Store<T> {
  let current: { value: T } | null = null;
  const listeners = new Set<() => void>();

  // Na primeira leitura, e em silêncio: ela acontece durante a renderização.
  const get = () => (current ??= { value: createInitial() }).value;

  return {
    get,
    set(next) {
      if (Object.is(next, get())) return;
      current = { value: next };
      listeners.forEach((listener) => listener());
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
