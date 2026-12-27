import { Bike, CalendarClock, ShoppingBag } from "lucide-react";
import { useId } from "react";
import { formatBRL } from "@/lib/calculations/money";
import { customerText } from "@/lib/orders/customer";
import { groupOrders, viewOf, type OrderView } from "@/lib/orders/list";
import { paymentText } from "@/lib/orders/payment";
import { statusText } from "@/lib/orders/status";
import {
  formatOrderTime,
  formatScheduled,
  formatWaiting,
  waitingMinutes,
} from "@/lib/orders/time";
import type { AdminOrder } from "@/types/order";
import styles from "./orders.module.css";

type Props = {
  orders: AdminOrder[];
  view: OrderView;
  selectedId: string | null;
  timeZone: string;
  now: number | null;
  /** No lugar do texto de quando não há encerrados. */
  closedEmptyText?: string;
  onSelect: (order: AdminOrder) => void;
};

const EMPTY: Record<OrderView, string> = {
  open: "Nenhum pedido em andamento. Quando chegar um, ele aparece aqui, aguardando confirmação.",
  closed: "Nenhum pedido encerrado. Os concluídos e cancelados ficam aqui.",
};

export function OrderList({ orders, view, closedEmptyText, ...row }: Props) {
  const id = useId();
  const groups = groupOrders(orders, view);
  if (groups.length === 0) {
    return (
      <p className="px-4 py-10 text-center text-pretty text-muted-foreground">
        {(view === "closed" && closedEmptyText) || EMPTY[view]}
      </p>
    );
  }

  return groups.map(({ status, orders }) => (
    <section key={status} aria-labelledby={`${id}-${status}`}>
      <h3
        id={`${id}-${status}`}
        className={styles.rail}
        data-pending={status === "pending" || undefined}
      >
        {statusText(status)}
        <span className="tabular-nums">{orders.length}</span>
      </h3>
      <ul>
        {orders.map((order) => (
          <li key={order.id} className="border-b border-border">
            <OrderRow order={order} {...row} />
          </li>
        ))}
      </ul>
    </section>
  ));
}

function OrderRow({
  order,
  selectedId,
  timeZone,
  now,
  onSelect,
}: Pick<Props, "selectedId" | "timeZone" | "now" | "onSelect"> & {
  order: AdminOrder;
}) {
  const Icon = order.fulfillment === "delivery" ? Bike : ShoppingBag;
  const isPending = order.status === "pending";
  const isOpen = viewOf(order.status) === "open";

  return (
    <button
      type="button"
      data-order={order.id}
      aria-current={order.id === selectedId ? "true" : undefined}
      onClick={() => onSelect(order)}
      className={styles.row}
    >
      <span className="flex items-start justify-between gap-3 max-[19rem]:flex-wrap">
        <span className="font-display text-[2rem] leading-none tabular-nums">
          <span className="sr-only">Pedido </span>
          {order.number}
        </span>
        <span className="flex flex-col items-end leading-tight tabular-nums">
          {isOpen && order.scheduledFor ? (
            <span className="mb-1 flex items-center gap-1.5 rounded-md bg-accent px-2 py-1 text-lg font-bold text-accent-foreground">
              <CalendarClock
                className="size-5 shrink-0"
                strokeWidth={2}
                aria-hidden="true"
              />
              <span className="sr-only">, marcado </span>
              Para {formatScheduled(order.scheduledFor, timeZone, now)}
            </span>
          ) : isOpen && now !== null ? (
            <span
              className={`text-xl font-bold ${isPending ? "text-accent-foreground" : ""}`}
            >
              <span className="sr-only">, espera </span>
              {formatWaiting(waitingMinutes(order.createdAt, now))}
            </span>
          ) : null}
          <span className="text-sm text-muted-foreground">
            <span className="sr-only">, feito às </span>
            {formatOrderTime(order.createdAt, timeZone, now)}
          </span>
        </span>
      </span>
      <span className="line-clamp-1 font-semibold wrap-anywhere">
        {customerText(order.customerName)}
      </span>
      <span className="truncate">
        {order.items
          .map(({ quantity, name }) => `${quantity}× ${name}`)
          .join(", ")}
      </span>
      <span className="flex items-end justify-between gap-3 text-sm max-[19rem]:flex-wrap">
        <span className="flex min-w-0 flex-wrap items-center gap-x-3 text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <Icon className="size-4" strokeWidth={1.75} aria-hidden="true" />
            {order.fulfillment === "delivery" ? "Entrega" : "Retirada"}
          </span>
          <span>{paymentText(order)}</span>
        </span>
        <span className="shrink-0 text-base font-semibold tabular-nums">
          {formatBRL(order.totalCents)}
        </span>
      </span>
    </button>
  );
}
