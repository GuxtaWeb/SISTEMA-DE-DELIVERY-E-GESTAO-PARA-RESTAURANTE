import type { Tables } from "@/types/database";
import type { AdminOrder, AdminOrderItem, AdminOrderOption } from "@/types/order";
import { compareText } from "./shared-rows";

/* Das linhas do banco para o pedido do painel. */

export type OptionRow = Pick<
  Tables<"order_item_options">,
  "id" | "group_name" | "kind" | "name" | "price_cents" | "quantity" | "created_at"
>;

export type ItemRow = Pick<
  Tables<"order_items">,
  | "id"
  | "name"
  | "unit_price_cents"
  | "unit_discount_cents"
  | "quantity"
  | "note"
  | "created_at"
> & { order_item_options: OptionRow[] };

export type OrderRow = Omit<
  Tables<"orders">,
  | "public_token"
  | "idempotency_key"
  | "customer_id"
  | "delivery_zone_id"
  | "personal_data_erased_at"
> & { order_items: ItemRow[] };

/** Sem coluna de ordem: o `created_at` avança a cada linha; o id só desempata. */
const inOrder = <Row extends { id: string; created_at: string }>(rows: Row[]) =>
  rows.toSorted(
    (a, b) =>
      compareText(a.created_at, b.created_at) || compareText(a.id, b.id),
  );

export function toAdminOrder(row: OrderRow): AdminOrder {
  return {
    id: row.id,
    number: row.number,
    status: row.status,
    fulfillment: row.fulfillment,
    customerName: row.customer_name,
    customerPhone: row.customer_phone,
    address: toAddress(row),
    deliveryZoneName: row.delivery_zone_name,
    subtotalCents: row.subtotal_cents,
    discountCents: row.discount_cents,
    deliveryFeeCents: row.delivery_fee_cents,
    totalCents: row.total_cents,
    paymentMethod: row.payment_method,
    paymentStatus: row.payment_status,
    changeForCents: row.change_for_cents,
    createdAt: row.created_at,
    scheduledFor: row.scheduled_for,
    confirmedAt: row.confirmed_at,
    preparingAt: row.preparing_at,
    readyAt: row.ready_at,
    outAt: row.out_at,
    completedAt: row.completed_at,
    cancelledAt: row.cancelled_at,
    items: inOrder(row.order_items).map(toItem),
  };
}

function toAddress(row: OrderRow): AdminOrder["address"] {
  if (row.fulfillment === "pickup" || row.customer_name === null) return null;
  return {
    cep: row.address_cep ?? "",
    street: row.address_street ?? "",
    number: row.address_number ?? "",
    neighborhood: row.address_neighborhood ?? "",
    complement: row.address_complement ?? "",
    reference: row.address_reference ?? "",
  };
}

function toItem(row: ItemRow): AdminOrderItem {
  return {
    id: row.id,
    name: row.name,
    unitPriceCents: row.unit_price_cents,
    unitDiscountCents: row.unit_discount_cents,
    quantity: row.quantity,
    note: row.note,
    options: inOrder(row.order_item_options).map(toOption),
  };
}

function toOption(row: OptionRow): AdminOrderOption {
  return {
    id: row.id,
    groupName: row.group_name,
    kind: row.kind,
    name: row.name,
    priceCents: row.price_cents,
    quantity: row.quantity,
  };
}
