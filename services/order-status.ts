import "server-only";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createSecretClient } from "@/lib/supabase/secret";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";
import { unwrap } from "./db/read";

type Enums = Database["public"]["Enums"];

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** O que a página do cliente mostra, como `get_public_order` devolve. */
export type PublicOrderRow = {
  number: number;
  status: Enums["order_status"];
  fulfillment: Enums["order_fulfillment"];
  created_at: string;
  scheduled_for: string | null;
  confirmed_at: string | null;
  preparing_at: string | null;
  ready_at: string | null;
  out_at: string | null;
  completed_at: string | null;
  cancelled_at: string | null;
  eta_minutes: number | null;
  neighborhood: string | null;
  items: {
    name: string;
    quantity: number;
    unit_price_cents: number;
    unit_discount_cents: number;
    note: string | null;
    options: {
      group_name: string;
      name: string;
      price_cents: number;
      quantity: number;
    }[];
  }[];
  subtotal_cents: number;
  discount_cents: number;
  delivery_fee_cents: number;
  total_cents: number;
  payment_method: Enums["payment_method"];
  payment_status: Enums["payment_status"];
  change_for_cents: number | null;
  pix: { key: string; name: string; city: string } | null;
};

export type ChangeResult<Status> = {
  result: "ok" | "stale" | "not_allowed";
  /** O que está valendo no banco depois da chamada. */
  status: Status;
};

function readEnv() {
  const env = getSupabaseEnv();
  if (!env) throw new Error("A loja está sem banco.");
  return env;
}

/** Nulo quando o pedido não existe. */
export async function getPublicOrder(
  token: string,
): Promise<PublicOrderRow | null> {
  if (!UUID.test(token)) return null;
  const { data, error } = await createSecretClient(
    readEnv().url,
  ).rpc("get_public_order", { token });
  // `unwrap` não serve aqui: nulo é resposta. Só o código, sem o código do pedido.
  if (error) {
    throw new Error(`Não deu para ler o pedido (${error.code ?? "sem código"}).`);
  }
  return data as PublicOrderRow | null;
}

/** Quem trava é o banco, com a sessão de quem chamou. */
export async function setOrderStatus(
  orderId: string,
  from: Enums["order_status"],
  to: Enums["order_status"],
): Promise<ChangeResult<Enums["order_status"]>> {
  const { supabase } = await createClient(readEnv());
  const response = await supabase.rpc("set_order_status", {
    order_id: orderId,
    from_status: from,
    to_status: to,
  });
  return unwrap("set_order_status", response) as ChangeResult<
    Enums["order_status"]
  >;
}

export async function setPaymentStatus(
  orderId: string,
  to: Enums["payment_status"],
): Promise<ChangeResult<Enums["payment_status"]>> {
  const { supabase } = await createClient(readEnv());
  const response = await supabase.rpc("set_payment_status", {
    order_id: orderId,
    to_status: to,
  });
  return unwrap("set_payment_status", response) as ChangeResult<
    Enums["payment_status"]
  >;
}
