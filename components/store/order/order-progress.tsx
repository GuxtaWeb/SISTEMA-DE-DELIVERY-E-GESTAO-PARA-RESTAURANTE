import { X } from "lucide-react";
import { orderSteps, statusText } from "@/lib/orders/status";
import { formatOrderTime } from "@/lib/orders/time";
import type { OrderStatus, PublicOrder } from "@/types/order";

type Props = { order: PublicOrder; timeZone: string; now: number };

const STAMPS = {
  pending: "createdAt",
  confirmed: "confirmedAt",
  preparing: "preparingAt",
  ready: "readyAt",
  out: "outAt",
  completed: "completedAt",
  cancelled: "cancelledAt",
} as const satisfies Record<OrderStatus, keyof PublicOrder>;

/**
 * As etapas do pedido. Feita é bola cheia, a atual é um anel com texto forte e
 * a futura é um anel tracejado: a diferença não depende de cor.
 */
export function OrderProgress({ order, timeZone, now }: Props) {
  const { status } = order;
  const isCancelled = status === "cancelled";
  const all = orderSteps(order);
  // Cancelado mostra só por onde passou, e termina nele.
  const steps: OrderStatus[] = isCancelled
    ? [
        ...all.filter((step) => step === "pending" || order[STAMPS[step]]),
        "cancelled",
      ]
    : all;
  const current = steps.indexOf(status);

  return (
    <section>
      <h2 className="font-display text-xl/tight">Andamento</h2>
      <ol className="mt-4">
        {steps.map((step, index) => {
          const isDone =
            index < current || (step === status && status === "completed");
          const isCurrent = !isDone && index === current;
          const at = index <= current ? order[STAMPS[step]] : null;

          return (
            <li
              key={step}
              aria-current={isCurrent ? "step" : undefined}
              className="relative flex min-h-14 gap-3 pb-3 last:min-h-0 last:pb-0"
            >
              {index < steps.length - 1 && (
                <span
                  aria-hidden="true"
                  className="absolute top-7 bottom-1 left-[0.6875rem] w-0.5 bg-foreground/20"
                >
                  <span
                    className={`block size-full origin-top bg-foreground transition-transform duration-360 motion-reduce:transition-none ${isDone ? "scale-y-100" : "scale-y-0"}`}
                  />
                </span>
              )}
              <span
                aria-hidden="true"
                className="relative mt-0.5 grid size-6 shrink-0 place-items-center"
              >
                <span
                  className={`absolute inset-0 rounded-full border-2 ${isCurrent ? "border-primary" : isDone ? "border-foreground" : "border-dashed border-input"}`}
                />
                <span
                  className={`size-full rounded-full transition-[transform,opacity] duration-360 motion-reduce:transition-none ${isDone ? "scale-100 bg-foreground opacity-100" : isCurrent ? "scale-50 bg-primary opacity-100" : "scale-0 opacity-0"}`}
                />
                {step === "cancelled" && (
                  <X className="absolute size-4 text-primary-foreground" />
                )}
              </span>
              <p
                className={`flex flex-1 flex-wrap items-baseline justify-between gap-x-3 ${isCurrent ? "text-lg font-bold" : isDone ? "font-semibold" : "text-muted-foreground"}`}
              >
                <span>
                  {/* Depois de confirmado, nada mais aguarda. */}
                  {isDone && step === "pending"
                    ? "Pedido recebido"
                    : statusText(step)}
                  {isDone && <span className="sr-only"> (etapa feita)</span>}
                </span>
                {at && (
                  <time
                    dateTime={at}
                    className="text-sm font-normal text-muted-foreground tabular-nums"
                  >
                    {formatOrderTime(at, timeZone, now)}
                  </time>
                )}
              </p>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
