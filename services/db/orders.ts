import type { SupabaseClient } from "@supabase/supabase-js";
import { nextDay, startOfDay } from "@/lib/orders/day";
import type { Database } from "@/types/database";
import { toAdminOrder } from "./order-rows";
import { readAll, retryOnce } from "./read";

const COLUMNS = `id, number, status, fulfillment, customer_name, customer_phone,
  delivery_zone_name, address_cep, address_street, address_number, address_neighborhood,
  address_complement, address_reference, subtotal_cents, discount_cents, delivery_fee_cents,
  total_cents, payment_method, payment_status, change_for_cents, created_at, scheduled_for,
  confirmed_at, preparing_at, ready_at, out_at, completed_at, cancelled_at,
  order_items (id, name, unit_price_cents, unit_discount_cents, quantity, note, created_at,
    order_item_options (id, group_name, kind, name, price_cents, quantity, created_at))`;

export type PanelFilter = {
  day: string;
  today: string;
  timeZone: string;
  /** O pedido aberto na tela: vem seja qual for o dia. */
  keep?: number;
};

/** Em andamento, sem limite de data; encerrados, só os do dia. */
function panelFilter({ day, today, timeZone, keep }: PanelFilter) {
  const at = (date: string) => `"${startOfDay(date, timeZone).toISOString()}"`;
  const closedOn = (status: "completed" | "cancelled") => {
    const column = `${status}_at`;
    // Hoje não tem fim: o que se encerra agora não pode ficar de fora.
    const end = day === today ? "" : `,${column}.lt.${at(nextDay(day))}`;
    return `and(status.eq.${status},${column}.gte.${at(day)}${end})`;
  };

  return [
    "status.in.(pending,confirmed,preparing,ready,out)",
    closedOn("completed"),
    closedOn("cancelled"),
    ...(keep ? [`number.eq.${keep}`] : []),
  ].join(",");
}

/**
 * Uma consulta só: entre duas, um pedido que mudasse de grupo sumiria. O erro
 * leva só o código.
 */
export async function readPanelRows(
  client: SupabaseClient<Database>,
  filter: PanelFilter,
) {
  const or = panelFilter(filter);
  let code: string | undefined;
  const query = () => {
    const request = client
      .from("orders")
      .select(COLUMNS, { count: "exact" })
      .or(or)
      .order("number");
    return {
      async range(from: number, to: number) {
        const response = await request.range(from, to);
        code = response.error?.code;
        return response;
      },
    };
  };

  try {
    const rows = await retryOnce(() => readAll("orders", query));
    return rows.map(toAdminOrder);
  } catch {
    throw Object.assign(new Error("Não deu para ler os pedidos."), { code });
  }
}
