import type { AdminOrder, OrderStatus } from "@/types/order";

export type OrderView = "open" | "closed";
export type OrderGroup = { status: OrderStatus; orders: AdminOrder[] };

const VIEWS: Record<OrderView, OrderStatus[]> = {
  open: ["pending", "confirmed", "preparing", "ready", "out"],
  closed: ["completed", "cancelled"],
};

export const viewOf = (status: OrderStatus): OrderView =>
  VIEWS.closed.includes(status) ? "closed" : "open";

/**
 * Em andamento, quem espera há mais tempo vem antes, e o marcado só começa a
 * esperar na hora dele; encerrados, o mais novo.
 */
export function groupOrders(
  orders: AdminOrder[],
  view: OrderView,
): OrderGroup[] {
  const direction = view === "open" ? 1 : -1;
  const since = ({ createdAt, scheduledFor }: AdminOrder) =>
    Date.parse((view === "open" && scheduledFor) || createdAt);
  return VIEWS[view].flatMap((status) => {
    const group = orders
      .filter((order) => order.status === status)
      .sort((a, b) => direction * (since(a) - since(b)));
    return group.length > 0 ? { status, orders: group } : [];
  });
}

export const countPending = (orders: AdminOrder[]) =>
  orders.filter(({ status }) => status === "pending").length;
