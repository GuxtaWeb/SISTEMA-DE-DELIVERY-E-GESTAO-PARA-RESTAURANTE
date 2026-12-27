import { io } from "next/cache";
import { Suspense } from "react";
import { getStoreStatus, hasSlots } from "@/lib/calculations/store-hours";
import { describeStatus } from "@/lib/restaurant/hours-text";
import type { Operation } from "@/types/restaurant";

/** Aberto ou fechado agora, com o horário. Calculado a cada visita. */
export function StoreStatus({ operation }: { operation: Operation }) {
  return (
    <span className="inline-flex min-w-[min(9rem,100%)] items-center gap-2 font-semibold">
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
  const now = new Date();
  const status = getStoreStatus(operation, now);
  const canSchedule = !status.isOpen && hasSlots(operation, now);
  const text = describeStatus(status);

  return (
    <>
      <span
        aria-hidden="true"
        className={`size-2.5 shrink-0 rounded-full ${status.isOpen ? "bg-[#2e7d3a]" : "bg-destructive"}`}
      />
      {canSchedule ? `${text}. Já dá para agendar.` : text}
    </>
  );
}
