import "server-only";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createSecretClient } from "@/lib/supabase/secret";
import type { OrderRequest, PlaceOrderResult } from "@/types/checkout";

const TIMEOUT_MS = 10_000;

/** O que `create_order` devolve. */
type Answer =
  | { result: "created" | "existing"; public_token: string }
  | { result: "total_changed"; total_cents: number }
  | {
      result: "refused";
      reason: "closed" | "not_served" | "pickup" | "payment" | "schedule";
    }
  | { result: "refused"; reason: "items"; product_ids: string[] }
  | { result: "refused"; reason: "below_minimum"; missing_cents: number }
  | { result: "refused"; reason: "change"; total_cents: number };

/** O jsonb do contrato (docs/fase-4.md, seção 3). */
function toRequest({ key, seenTotalCents, details, items }: OrderRequest) {
  const { name, phone, address, payment, changeForCents, scheduledFor } =
    details;
  return {
    key,
    seen_total_cents: seenTotalCents,
    name,
    phone,
    fulfillment: address ? "delivery" : "pickup",
    address,
    payment,
    ...(changeForCents !== null && { change_for_cents: changeForCents }),
    ...(scheduledFor !== null && { scheduled_for: scheduledFor }),
    items: items.map(({ productId, quantity, note, options }) => ({
      product_id: productId,
      quantity,
      note,
      options: options.map(({ optionId, quantity }) => ({
        option_id: optionId,
        quantity,
      })),
    })),
  };
}

function toResult(answer: Answer): PlaceOrderResult {
  if (answer.result === "total_changed") {
    return { result: answer.result, totalCents: answer.total_cents };
  }
  if (answer.result !== "refused") {
    return { result: answer.result, token: answer.public_token };
  }
  const { result, reason } = answer;
  switch (reason) {
    case "items":
      return { result, reason, productIds: answer.product_ids };
    case "below_minimum":
      return { result, reason, missingCents: answer.missing_cents };
    case "change":
      return { result, reason, totalCents: answer.total_cents };
    default:
      return { result, reason };
  }
}

/**
 * O código do pedido em que um envio sem resposta se transformou; null se ele não chegou.
 * `create_order` procura a chave antes de conferir o resto, mesmo com a loja fechada, e
 * espera um envio ainda em andamento. Sem os outros campos, nunca grava.
 */
export async function findOrder(key: string): Promise<string | null> {
  const env = getSupabaseEnv();
  if (!env) return null;
  const { data, error } = await createSecretClient(env.url)
    .rpc("create_order", { request: { key } })
    .abortSignal(AbortSignal.timeout(TIMEOUT_MS));
  if (error?.code === "22023") return null;
  if (error) throw new Error(`Não deu para procurar o pedido (${error.code}).`);
  const answer = data as Answer;
  return "public_token" in answer ? answer.public_token : null;
}

/** O registro leva só o código do erro: a mensagem do banco pode citar o cliente. */
export async function createOrder(
  order: OrderRequest,
): Promise<PlaceOrderResult> {
  try {
    const env = getSupabaseEnv();
    if (!env) return { result: "unavailable" };
    const client = createSecretClient(env.url);
    const call = () =>
      client
        .rpc("create_order", { request: toRequest(order) })
        .abortSignal(AbortSignal.timeout(TIMEOUT_MS));

    let response = await call();
    // Algo do cardápio foi apagado entre a conferência e a gravação: confere de novo.
    if (response.error?.code === "23503") response = await call();

    const { data, error } = response;
    if (!error) return toResult(data as Answer);
    console.error("Não foi possível gravar o pedido.", error.code);
    // Classe 22: dado que o banco não aceita.
    return {
      result: error.code?.startsWith("22") ? "invalid" : "unavailable",
    };
  } catch (error) {
    const code = (error as { code?: string }).code ?? "";
    console.error("Não foi possível gravar o pedido.", code);
    return { result: "unavailable" };
  }
}
