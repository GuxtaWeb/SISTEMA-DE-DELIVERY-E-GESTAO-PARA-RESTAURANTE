import { priceLine } from "@/lib/calculations/order-totals";
import type { AdminOrder, AdminOrderItem, Cents } from "@/types/order";
import type { PaymentMethod } from "@/types/restaurant";

const METHOD: Record<PaymentMethod, string> = {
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

export function changeToTakeCents({
  changeForCents,
  totalCents,
}: AdminOrder): Cents | null {
  return changeForCents === null ? null : changeForCents - totalCents;
}

export function itemTotalCents(item: AdminOrderItem): Cents {
  return priceLine({
    unitPriceCents: item.unitPriceCents,
    promoPriceCents: item.unitPriceCents - item.unitDiscountCents,
    options: item.options,
    quantity: item.quantity,
  }).totalCents;
}
