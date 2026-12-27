import type { Cents, OrderFulfillment } from "./order";

/** Um passo do gráfico: a hora, o dia ou o mês, no fuso do restaurante. */
export type SalesPoint = {
  /** "2026-12-24T18:00", "2026-12-24" ou "2026-12", conforme o `step`. */
  at: string;
  orders: number;
  salesCents: Cents;
};

/** As vendas concluídas de um período, somadas pelo banco. */
export type SalesSummary = {
  orders: number;
  /** Já com desconto e sem a taxa de entrega. */
  salesCents: Cents;
  deliveryFeeCents: Cents;
  /** Null sem nenhuma venda. */
  averageTicketCents: Cents | null;
  step: "hour" | "day" | "month";
  /** Todos os passos do período, os zerados também. */
  points: SalesPoint[];
  topProducts: { name: string; quantity: number; salesCents: Cents }[];
};

export type RecentSale = {
  id: string;
  number: number;
  /** Null quando os dados pessoais foram apagados. */
  customerName: string | null;
  fulfillment: OrderFulfillment;
  /** O que o cliente pagou, com a entrega. */
  totalCents: Cents;
  deliveryFeeCents: Cents;
  completedAt: string;
};
