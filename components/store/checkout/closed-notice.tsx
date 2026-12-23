import { useStoreStatus } from "@/hooks/use-store-status";
import { priceCart } from "@/lib/cart/cart-lines";
import { describeBlocker } from "@/lib/checkout/blocker";
import type { Operation } from "@/types/restaurant";

/**
 * Avisa da loja fechada no esqueleto e no formulário: não depende do carrinho,
 * e assim nada desce quando os preços chegam.
 */
export function ClosedNotice({
  operation,
  canSchedule,
}: {
  operation: Operation;
  canSchedule: boolean;
}) {
  const status = useStoreStatus(operation);
  if (!status || status.isOpen) return null;

  return (
    <p className="mb-6 max-w-3xl rounded-lg bg-accent px-4 py-3 text-pretty text-accent-foreground">
      <strong>
        {describeBlocker({
          status,
          lines: [],
          totals: priceCart([], 0),
          served: null,
        })}
      </strong>{" "}
      {canSchedule
        ? "Já dá para fazer o pedido: é só escolher um horário."
        : "Dá para deixar tudo pronto e finalizar quando abrir."}
    </p>
  );
}
