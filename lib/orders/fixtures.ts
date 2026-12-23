import type { AdminOrder } from "@/types/order";

/** Pedido mínimo para os testes: cada caso muda só o que importa. */
export function orderWith(changes: Partial<AdminOrder> = {}): AdminOrder {
  return {
    id: "a",
    number: 142,
    status: "pending",
    fulfillment: "delivery",
    customerName: "Mariana",
    customerPhone: "11912345678",
    address: null,
    deliveryZoneName: null,
    subtotalCents: 8690,
    discountCents: 0,
    deliveryFeeCents: 0,
    totalCents: 8690,
    paymentMethod: "pix",
    paymentStatus: "pending",
    changeForCents: null,
    createdAt: "2026-12-23T22:42:00Z",
    scheduledFor: null,
    confirmedAt: null,
    preparingAt: null,
    readyAt: null,
    outAt: null,
    completedAt: null,
    cancelledAt: null,
    items: [],
    ...changes,
  };
}
