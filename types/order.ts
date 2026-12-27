import type { OptionGroupKind } from "./catalog";
import type { Address } from "./checkout";
import type { Operation, PaymentMethod } from "./restaurant";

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
  /** Nome e telefone são null quando os dados pessoais foram apagados. */
  customerName: string | null;
  customerPhone: string | null;
  /** Null na retirada e quando os dados foram apagados. Campo vazio é "". */
  address: Address | null;
  deliveryZoneName: string | null;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  changeForCents: Cents | null;
  createdAt: string;
  /** Null é o quanto antes. */
  scheduledFor: string | null;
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

export type PublicOrderOption = Pick<
  AdminOrderOption,
  "groupName" | "name" | "priceCents" | "quantity"
>;

export type PublicOrderItem = Omit<AdminOrderItem, "id" | "options"> & {
  options: PublicOrderOption[];
};

/** Para quem o Pix vai, como está nas Configurações. */
export type PixReceiver = { key: string; name: string; city: string };

/**
 * O pedido como a página do cliente o mostra. Sem nome, telefone, rua nem
 * número de quem pediu: o link é repassado.
 */
export type PublicOrder = OrderTotals &
  Pick<
    AdminOrder,
    | "number"
    | "status"
    | "fulfillment"
    | "createdAt"
    | "confirmedAt"
    | "preparingAt"
    | "readyAt"
    | "outAt"
    | "completedAt"
    | "cancelledAt"
    | "paymentMethod"
    | "paymentStatus"
    | "changeForCents"
  > & {
    scheduledFor: string | null;
    etaMinutes: number | null;
    neighborhood: string | null;
    items: PublicOrderItem[];
    /** Null quando não há chave, já foi pago ou o pedido foi cancelado. */
    pix: PixReceiver | null;
  };

/** Uma leitura do painel. Os dias são "AAAA-MM-DD" no fuso do restaurante. */
export type PanelOrders = {
  orders: AdminOrder[];
  timeZone: string;
  /** O dia dos encerrados que vieram. */
  day: string;
  today: string;
  /** Aberto ou fechado: o botão do painel se atualiza junto com os pedidos. */
  operation: Operation;
};
