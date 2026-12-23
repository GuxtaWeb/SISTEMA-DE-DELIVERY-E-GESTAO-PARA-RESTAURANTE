import { CircleAlert, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  actionText,
  backText,
  nextStatus,
  previousStatus,
} from "@/lib/orders/status";
import type { AdminOrder, OrderStatus } from "@/types/order";
import styles from "./orders.module.css";

type Props = {
  order: AdminOrder;
  /** A etapa que está sendo salva. */
  savingTo: OrderStatus | null;
  isBusy: boolean;
  notice: string | null;
  onChange: (to: OrderStatus) => void;
};

/**
 * O próximo passo fica sempre no pé, no mesmo lugar, haja ou não volta: em
 * tela estreita a volta vai por cima dele; na larga, ao lado.
 */
export function ActionBar({
  order,
  savingTo,
  isBusy,
  notice,
  onChange,
}: Props) {
  const next = nextStatus(order);
  const previous = previousStatus(order);

  return (
    <div className={styles.actionBar}>
      <div role="alert">
        {notice && (
          <p className="mb-2 flex animate-roll items-start gap-2 rounded-lg bg-accent p-3 font-semibold text-pretty text-accent-foreground">
            <CircleAlert
              className="mt-0.5 size-5 shrink-0"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            {notice}
          </p>
        )}
      </div>
      <div className={styles.actions}>
        {previous && (
          <Button
            key="previous"
            variant={next ? "ghost" : "outline"}
            className={`${styles.previous} aria-disabled:opacity-50`}
            aria-disabled={isBusy || undefined}
            onClick={() => onChange(previous)}
          >
            <Undo2 strokeWidth={1.75} aria-hidden="true" />
            {savingTo === previous ? "Voltando…" : backText(previous)}
          </Button>
        )}
        {next && (
          <Button
            key="next"
            className={`${styles.next} aria-disabled:opacity-60`}
            aria-disabled={isBusy || undefined}
            onClick={() => onChange(next)}
          >
            {savingTo === next ? "Salvando…" : actionText(next)}
          </Button>
        )}
      </div>
    </div>
  );
}
