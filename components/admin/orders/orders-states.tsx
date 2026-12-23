import { RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import styles from "./orders.module.css";

/** A mesma forma da tela, para nada pular quando os pedidos chegam. */
export function OrdersSkeleton() {
  return (
    <div className={styles.screen}>
      <p role="status" className="sr-only">
        Carregando os pedidos
      </p>
      <div className={styles.panes} aria-hidden="true">
        <div className={styles.list}>
          <div className="flex gap-2 p-2">
            <span className="h-11 flex-1 rounded-full bg-secondary" />
            <span className="h-11 flex-1 rounded-full bg-muted" />
          </div>
          <div className={styles.rail}>
            <span className="h-3 w-40 rounded-full bg-card/70" />
          </div>
          {[0, 1, 2, 3].map((row) => (
            <div key={row} className="border-b border-border">
              <div className={styles.row}>
                <span className="flex justify-between">
                  <span className="h-8 w-16 rounded-md bg-secondary" />
                  <span className="h-8 w-14 rounded-md bg-secondary" />
                </span>
                <span className="my-1 h-4 w-1/2 rounded-full bg-secondary" />
                <span className="my-1 h-4 w-4/5 rounded-full bg-muted" />
                <span className="my-1 h-4 w-3/5 rounded-full bg-muted" />
              </div>
            </div>
          ))}
        </div>
        <div className={styles.detail}>
          <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 p-6">
            <span className="h-14 w-32 rounded-md bg-muted" />
            <span className="h-5 w-1/2 rounded-full bg-muted" />
            <span className="h-24 rounded-lg bg-muted" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function OrdersError({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert" className="mx-auto max-w-sm px-5 py-16 text-center">
      <p className="text-lg font-semibold text-balance">
        Não conseguimos carregar os pedidos.
      </p>
      <p className="mt-1 text-pretty text-muted-foreground">
        Confira a internet. Os pedidos continuam guardados.
      </p>
      <Button size="lg" className="mt-5" onClick={onRetry}>
        <RotateCw strokeWidth={1.75} aria-hidden="true" />
        Tentar de novo
      </Button>
    </div>
  );
}
