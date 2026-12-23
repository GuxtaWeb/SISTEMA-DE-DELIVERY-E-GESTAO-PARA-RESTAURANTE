"use client";

import { useMemo, useSyncExternalStore } from "react";
import { getStoreStatus } from "@/lib/calculations/store-hours";
import type { Operation, StoreStatus } from "@/types/restaurant";

const MINUTE = 60_000;

// Acorda na virada do minuto, que é quando a loja abre ou fecha. A aba que
// volta também confere: em segundo plano, o temporizador atrasa.
function subscribe(listener: () => void) {
  let timer: number;
  const wake = () => {
    listener();
    window.clearTimeout(timer);
    timer = window.setTimeout(wake, MINUTE - (Date.now() % MINUTE));
  };
  wake();
  document.addEventListener("visibilitychange", wake);
  return () => {
    window.clearTimeout(timer);
    document.removeEventListener("visibilitychange", wake);
  };
}

const currentMinute = () => Math.floor(Date.now() / MINUTE);

/** O começo do minuto de agora, que vira com a página aberta. */
export function useMinute(): Date | null {
  const minute = useSyncExternalStore<number | null>(
    subscribe,
    currentMinute,
    () => null,
  );
  return useMemo(
    () => (minute === null ? null : new Date(minute * MINUTE)),
    [minute],
  );
}

/**
 * Aberto ou fechado, acompanhando o relógio com a página aberta. Null até o
 * navegador assumir. É só para avisar: quem decide é o servidor.
 */
export function useStoreStatus(operation: Operation): StoreStatus | null {
  const now = useMinute();
  return useMemo(
    () => (now ? getStoreStatus(operation, now) : null),
    [operation, now],
  );
}
