/** Dinheiro em centavos inteiros: R$ 32,90 é 3290. */
export type Cents = number;

export type PricedOption = {
  priceCents: Cents;
  quantity: number;
};

/** Um item do pedido com os preços já conhecidos. */
export type PricedLine = {
  unitPriceCents: Cents;
  /** Preço promocional em vigor, ou null quando não há promoção. */
  promoPriceCents: Cents | null;
  options: PricedOption[];
  quantity: number;
};

export type OrderTotals = {
  subtotalCents: Cents;
  discountCents: Cents;
  deliveryFeeCents: Cents;
  totalCents: Cents;
};
