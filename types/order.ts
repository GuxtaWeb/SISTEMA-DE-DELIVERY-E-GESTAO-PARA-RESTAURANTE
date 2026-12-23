import type { OptionGroupKind } from "./catalog";
import type { Address } from "./checkout";
import type { PaymentMethod } from "./restaurant";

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

/** Iguais aos enums do banco. */
export type OrderStatus =
  | "pending"
  | "confirmed"
  | "preparing"
  | "ready"
  | "out"
  | "completed"
  | "cancelled";
export type PaymentStatus = "pending" | "paid";
export type OrderFulfillment = "delivery" | "pickup";

export type AdminOrderOption = {
  id: string;
  groupName: string;
  kind: OptionGroupKind;
  name: string;
  priceCents: Cents;
  quantity: number;
};

export type AdminOrderItem = {
  id: string;
  name: string;
  /** Preço normal, sem as opções. */
  unitPriceCents: Cents;
  unitDiscountCents: Cents;
  quantity: number;
  note: string | null;
  options: AdminOrderOption[];
};

/** O pedido como o painel o mostra. Os horários são texto ISO; null é etapa que não houve. */
export type AdminOrder = OrderTotals & {
  id: string;
  number: number;
  status: OrderStatus;
  fulfillment: OrderFulfillment;
  customerName: string;
  customerPhone: string;
  /** Null na retirada. Campo vazio é "". */
  address: Address | null;
  deliveryZoneName: string | null;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  changeForCents: Cents | null;
  createdAt: string;
  confirmedAt: string | null;
  preparingAt: string | null;
  readyAt: string | null;
  outAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  items: AdminOrderItem[];
};

/** Retorno das funções do banco. `status` é o que está valendo lá. */
export type OrderChange<Status> = {
  result: "ok" | "stale" | "not_allowed";
  status: Status;
};
