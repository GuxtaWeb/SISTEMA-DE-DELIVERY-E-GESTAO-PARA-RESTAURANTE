"use server";

import {
  paymentChangeSchema,
  statusChangeSchema,
} from "@/lib/validations/orders";
import { requireAdmin } from "@/services/auth";
import { setOrderStatus, setPaymentStatus } from "@/services/order-status";
import type { OrderStatus, PaymentStatus } from "@/types/order";

const INVALID = "Entrada inválida.";

/* Endpoints públicos: primeiro quem é, depois o que veio. */

export async function changeOrderStatus(
  id: string,
  from: OrderStatus,
  to: OrderStatus,
) {
  await requireAdmin();
  const input = statusChangeSchema.safeParse({ id, from, to });
  if (!input.success) throw new Error(INVALID);

  return setOrderStatus(input.data.id, input.data.from, input.data.to);
}

export async function changeOrderPayment(id: string, to: PaymentStatus) {
  await requireAdmin();
  const input = paymentChangeSchema.safeParse({ id, to });
  if (!input.success) throw new Error(INVALID);

  return setPaymentStatus(input.data.id, input.data.to);
}
