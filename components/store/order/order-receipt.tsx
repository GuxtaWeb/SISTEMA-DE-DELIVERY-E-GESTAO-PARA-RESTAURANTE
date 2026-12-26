import { Detail, Fact } from "@/components/store/fact";
import { LeaderLine } from "@/components/store/leader-line";
import { TotalsList } from "@/components/store/totals-list";
import { formatBRL } from "@/lib/calculations/money";
import { describeOptions } from "@/lib/cart/cart-lines";
import {
  changeToTakeCents,
  customerPaymentText,
  itemTotalCents,
} from "@/lib/orders/payment";
import type { PublicOrder } from "@/types/order";

/** A comanda do pedido já feito. */
export function OrderReceipt({ order }: { order: PublicOrder }) {
  const { items, fulfillment, neighborhood, deliveryFeeCents } = order;
  const change = changeToTakeCents(order);
  const receiving =
    fulfillment === "pickup"
      ? "Retirada no balcão"
      : neighborhood
        ? `Entrega em ${neighborhood}`
        : "Entrega";

  return (
    <section>
      <h2 className="font-display text-xl/tight">O que você pediu</h2>
      <ul className="mt-4 space-y-3">
        {items.map((item, index) => (
          // Os itens de um pedido feito não mudam de lugar.
          <li key={index}>
            <LeaderLine
              label={
                <span className="min-w-0 font-semibold wrap-anywhere">
                  {item.quantity} × {item.name}
                </span>
              }
              value={formatBRL(itemTotalCents(item))}
            />
            {item.options.length > 0 && (
              <Detail>{describeOptions(item.options)}</Detail>
            )}
            {item.note && <Detail>“{item.note}”</Detail>}
          </li>
        ))}
      </ul>
      <div className="mt-5 border-t border-dashed border-foreground/30 pt-5">
        <TotalsList totals={order}>
          <LeaderLine
            label={<span className="min-w-0 wrap-anywhere">{receiving}</span>}
            value={
              deliveryFeeCents === 0 ? "Sem taxa" : formatBRL(deliveryFeeCents)
            }
          />
        </TotalsList>
      </div>
      <p className="mt-6 flex flex-wrap items-baseline justify-between gap-x-3 border-t-2 border-foreground pt-4">
        Total
        <span className="ml-auto font-display text-2xl/tight tabular-nums max-[19rem]:text-[9vw]">
          {formatBRL(order.totalCents)}
        </span>
      </p>
      <div className="mt-6">
        <Fact title="Pagamento">
          <Detail>
            {customerPaymentText(order)}
            {order.changeForCents !== null &&
              `, troco para ${formatBRL(order.changeForCents)}`}
          </Detail>
          {change !== null && <Detail>{formatBRL(change)} de troco</Detail>}
        </Fact>
      </div>
    </section>
  );
}
