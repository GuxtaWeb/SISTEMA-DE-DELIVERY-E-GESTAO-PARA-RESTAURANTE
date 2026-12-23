import type { ReactNode } from "react";
import { formatBRL } from "@/lib/calculations/money";
import type { OrderTotals } from "@/types/order";
import { LeaderLine } from "./leader-line";

type Props = {
  totals: OrderTotals;
  /** A linha da entrega: quem usa sabe se já tem a taxa. */
  children: ReactNode;
};

/** Como se chega ao total. O total em si fica com quem usa. */
export function TotalsList({ totals, children }: Props) {
  return (
    <div className="space-y-2">
      <LeaderLine
        label={<span>Subtotal</span>}
        value={formatBRL(totals.subtotalCents)}
      />
      {totals.discountCents > 0 && (
        <LeaderLine
          label={<span>Promoções</span>}
          value={`− ${formatBRL(totals.discountCents)}`}
        />
      )}
      {children}
    </div>
  );
}
