"use client";

import { useLinkStatus } from "next/link";
import type { ReactNode } from "react";

/** O que está na tela continua lá enquanto o novo não chega: o toque avisa. */
export function PendingLabel({ children }: { children: ReactNode }) {
  const { pending } = useLinkStatus();
  return <span className={pending ? "opacity-50" : undefined}>{children}</span>;
}
