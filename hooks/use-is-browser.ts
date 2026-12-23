import { useSyncExternalStore } from "react";

const noSubscribe = () => () => {};

/** Falso no servidor e na hidratação: depois dele dá para ler o que é do aparelho. */
export function useIsBrowser(): boolean {
  return useSyncExternalStore(
    noSubscribe,
    () => true,
    () => false,
  );
}
