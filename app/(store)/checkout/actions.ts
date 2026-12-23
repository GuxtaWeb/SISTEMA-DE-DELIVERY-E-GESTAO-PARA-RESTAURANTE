"use server";

import { orderSchema } from "@/lib/validations/order";
import { createOrder } from "@/services/orders";
import { canProceed } from "@/services/rate-limit";
import type { PlaceOrderResult } from "@/types/checkout";

const LIMIT = { maxHits: 20, windowSeconds: 900 };
const LIMIT_TIMEOUT_MS = 10_000;

/** A contagem não tem prazo próprio: sem este, o envio poderia nunca responder. */
async function countAttempt(): Promise<boolean | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>((resolve) => {
    timer = setTimeout(resolve, LIMIT_TIMEOUT_MS, null);
  });
  try {
    return await Promise.race([canProceed("pedido", LIMIT), timeout]);
  } finally {
    clearTimeout(timer);
  }
}

/** Endpoint público: nada do que chega vale antes de conferido. */
export async function placeOrder(input: unknown): Promise<PlaceOrderResult> {
  const order = orderSchema.safeParse(input);
  if (!order.success) return { result: "invalid" };

  const isAllowed = await countAttempt();
  if (!isAllowed) {
    return { result: isAllowed === false ? "limited" : "unavailable" };
  }
  return createOrder(order.data);
}
