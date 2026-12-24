"use client";

import { useMemo } from "react";
import { getStoreStatus } from "@/lib/calculations/store-hours";
import type { Operation, StoreStatus } from "@/types/restaurant";
import { useMinute } from "./use-minute";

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
