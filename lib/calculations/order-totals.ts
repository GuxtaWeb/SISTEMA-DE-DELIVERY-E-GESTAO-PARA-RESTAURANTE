import type { Cents, OrderTotals, PricedLine } from "@/types/order";

export type LineTotals = Omit<OrderTotals, "deliveryFeeCents">;

/** O desconto é a diferença entre o preço normal e o promocional. */
export function priceLine(line: PricedLine): LineTotals {
  const optionsCents = sum(
    line.options.map((option) => option.priceCents * option.quantity),
  );
  const promoCents = line.promoPriceCents ?? line.unitPriceCents;
  const unitDiscountCents = Math.max(0, line.unitPriceCents - promoCents);

  const subtotalCents = (line.unitPriceCents + optionsCents) * line.quantity;
  const discountCents = unitDiscountCents * line.quantity;

  return {
    subtotalCents,
    discountCents,
    totalCents: subtotalCents - discountCents,
  };
}

/** Prévia do carrinho. O valor que vale é o calculado pelo banco ao criar o pedido. */
export function priceOrder(
  lines: PricedLine[],
  deliveryFeeCents: Cents,
): OrderTotals {
  const priced = lines.map(priceLine);
  const subtotalCents = sum(priced.map((line) => line.subtotalCents));
  const discountCents = sum(priced.map((line) => line.discountCents));

  return {
    subtotalCents,
    discountCents,
    deliveryFeeCents,
    totalCents: subtotalCents - discountCents + deliveryFeeCents,
  };
}

/** Quanto falta em produtos, já com desconto. A taxa de entrega não conta. */
export function missingForMinimumCents(
  totals: OrderTotals,
  minOrderCents: Cents,
): Cents {
  const productsCents = totals.subtotalCents - totals.discountCents;
  return Math.max(0, minOrderCents - productsCents);
}

function sum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}
