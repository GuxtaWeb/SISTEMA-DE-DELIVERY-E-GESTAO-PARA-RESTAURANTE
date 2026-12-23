"use client";

import { useMemo, useSyncExternalStore } from "react";

const MINUTE = 60_000;

const listeners = new Set<() => void>();
let timer: ReturnType<typeof setTimeout> | undefined;

// Acorda na virada do minuto, que é quando a loja abre ou fecha. A aba que
// volta também confere: em segundo plano, o temporizador atrasa.
function wake() {
  listeners.forEach((listener) => listener());
  schedule();
}

function schedule() {
  clearTimeout(timer);
  timer = setTimeout(wake, MINUTE - (Date.now() % MINUTE));
}

/** Um temporizador para todos os relógios da página. */
export function subscribeToMinute(listener: () => void) {
  if (listeners.size === 0) {
    document.addEventListener("visibilitychange", wake);
    schedule();
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size > 0) return;
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", wake);
  };
}

const currentMinute = () => Math.floor(Date.now() / MINUTE);

/** O começo do minuto de agora, que vira com a página aberta. */
export function useMinute(): Date | null {
  const minute = useSyncExternalStore<number | null>(
    subscribeToMinute,
    currentMinute,
    () => null,
  );
  return useMemo(
    () => (minute === null ? null : new Date(minute * MINUTE)),
    [minute],
  );
}
