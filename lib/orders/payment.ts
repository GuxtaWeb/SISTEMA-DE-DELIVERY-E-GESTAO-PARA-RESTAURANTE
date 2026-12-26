import { priceLine } from "@/lib/calculations/order-totals";
import type {
  AdminOrder,
  AdminOrderItem,
  Cents,
  PublicOrderItem,
} from "@/types/order";
import type { PaymentMethod } from "@/types/restaurant";

export const METHOD: Record<PaymentMethod, string> = {
  pix: "Pix",
  cash: "Dinheiro",
  card: "Cartão",
};

export function paymentText({
  paymentMethod,
  paymentStatus,
  status,
}: Pick<AdminOrder, "paymentMethod" | "paymentStatus" | "status">): string {
  const unpaid = status === "cancelled" ? "não pago" : "a receber";
  return `${METHOD[paymentMethod]}, ${paymentStatus === "paid" ? "pago" : unpaid}`;
}

/** O mesmo pagamento dito a quem pediu. */
export function customerPaymentText({
  paymentMethod,
  paymentStatus,
  status,
  fulfillment,
}: Pick<
  AdminOrder,
  "paymentMethod" | "paymentStatus" | "status" | "fulfillment"
>): string {
  const method = METHOD[paymentMethod];
  if (paymentStatus === "paid") return `${method}, pagamento confirmado`;
  if (status === "cancelled") return method;
  if (paymentMethod === "pix") {
    return `${method}, esperando o restaurante confirmar`;
  }
  const place = fulfillment === "delivery" ? "na entrega" : "no balcão";
  return `${method}, ${place}`;
}

export function changeToTakeCents({
  changeForCents,
  totalCents,
}: Pick<AdminOrder, "changeForCents" | "totalCents">): Cents | null {
  return changeForCents === null ? null : changeForCents - totalCents;
}

export function itemTotalCents(item: AdminOrderItem | PublicOrderItem): Cents {
  return priceLine({
    unitPriceCents: item.unitPriceCents,
    promoPriceCents: item.unitPriceCents - item.unitDiscountCents,
    options: item.options,
    quantity: item.quantity,
  }).totalCents;
}

export const paymentLabel = (status: AdminOrder["paymentStatus"]) =>
  status === "paid" ? "pago" : "a receber";
