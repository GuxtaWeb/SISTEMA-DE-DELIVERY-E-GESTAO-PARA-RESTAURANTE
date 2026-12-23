import "server-only";
import { getPublicOrder, type PublicOrderRow } from "@/services/order-status";
import { getSource } from "@/services/source";
import type { PublicOrder } from "@/types/order";

/** Null é pedido que não existe, endereço que nem código é ou loja sem banco. */
export async function readOrder(token: string): Promise<PublicOrder | null> {
  if (!getSource()) return null;
  const row = await getPublicOrder(token);
  return row && toPublicOrder(row);
}

/** Campo por campo: o que o banco passar a devolver a mais não vai ao navegador. */
function toPublicOrder(row: PublicOrderRow): PublicOrder {
  return {
    number: row.number,
    status: row.status,
    fulfillment: row.fulfillment,
    createdAt: row.created_at,
    scheduledFor: row.scheduled_for,
    confirmedAt: row.confirmed_at,
    preparingAt: row.preparing_at,
    readyAt: row.ready_at,
    outAt: row.out_at,
    completedAt: row.completed_at,
    cancelledAt: row.cancelled_at,
    etaMinutes: row.eta_minutes,
    neighborhood: row.neighborhood,
    items: row.items.map((item) => ({
      name: item.name,
      quantity: item.quantity,
      unitPriceCents: item.unit_price_cents,
      unitDiscountCents: item.unit_discount_cents,
      note: item.note,
      options: item.options.map((option) => ({
        groupName: option.group_name,
        name: option.name,
        priceCents: option.price_cents,
        quantity: option.quantity,
      })),
    })),
    subtotalCents: row.subtotal_cents,
    discountCents: row.discount_cents,
    deliveryFeeCents: row.delivery_fee_cents,
    totalCents: row.total_cents,
    paymentMethod: row.payment_method,
    paymentStatus: row.payment_status,
    changeForCents: row.change_for_cents,
    pix: row.pix,
  };
}
