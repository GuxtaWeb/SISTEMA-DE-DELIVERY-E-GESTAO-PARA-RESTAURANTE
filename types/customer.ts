import type { Address } from "./checkout";
import type { Cents, OrderFulfillment, OrderStatus, PaymentStatus } from "./order";
import type { PaymentMethod } from "./restaurant";

export type CustomerSummary = {
  id: string;
  name: string;
  phone: string;
  /** Sem os cancelados. */
  orders: number;
  /** Só os concluídos. */
  spentCents: Cents;
  lastOrderAt: string | null;
};

/** Uma página da busca. */
export type CustomerList = {
  total: number;
  customers: CustomerSummary[];
  timeZone: string;
};

export type CustomerOrder = {
  id: string;
  number: number;
  status: OrderStatus;
  fulfillment: OrderFulfillment;
  totalCents: Cents;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  createdAt: string;
};

export type CustomerDetail = CustomerSummary & {
  createdAt: string;
  /** Complemento e referência vazios são "". */
  addresses: (Address & { id: string })[];
  /** Com os cancelados: é o total da paginação. */
  ordersTotal: number;
  orderList: CustomerOrder[];
};
