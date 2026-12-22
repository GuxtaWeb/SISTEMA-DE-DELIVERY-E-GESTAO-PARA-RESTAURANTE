import { io } from "next/cache";
import { Suspense } from "react";
import { getStoreStatus } from "@/lib/calculations/store-hours";
import { describeStatus } from "@/lib/restaurant/hours-text";
import type { Operation } from "@/types/restaurant";

/** Aberto ou fechado agora, com o horário. Calculado a cada visita. */
export function StoreStatus({ operation }: { operation: Operation }) {
  return (
    <span className="inline-flex min-w-36 items-center gap-2 font-semibold">
      <Suspense
        fallback={<span className="h-4 w-32 animate-pulse rounded bg-muted" />}
      >
        <CurrentStatus operation={operation} />
      </Suspense>
    </span>
  );
}

async function CurrentStatus({ operation }: { operation: Operation }) {
  await io();
  const status = getStoreStatus(operation, new Date());

  return (
    <>
      <span
        aria-hidden="true"
        className={`size-2.5 rounded-full ${status.isOpen ? "bg-[#2e7d3a]" : "bg-destructive"}`}
      />
      {describeStatus(status)}
    </>
  );
}
