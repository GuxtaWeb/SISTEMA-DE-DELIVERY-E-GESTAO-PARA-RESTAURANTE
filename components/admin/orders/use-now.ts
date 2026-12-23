"use client";

import { useSyncExternalStore } from "react";

const MINUTE = 60_000;

// Como em hooks/use-store-status.ts: acorda na virada do minuto e quando a aba volta.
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

const currentMinute = () => Math.floor(Date.now() / MINUTE) * MINUTE;

/** O relógio da tela, em milissegundos. Null até o navegador assumir. */
export function useNow(): number | null {
  return useSyncExternalStore<number | null>(
    subscribe,
    currentMinute,
    () => null,
  );
}
