import "server-only";
import { z } from "zod";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import type { RecentSale, SalesSummary } from "@/types/sales";

/* As vendas do painel, com a sessão do administrador. Sem cache. */

const count = z.number().int().nonnegative();

/** O jsonb de `sales_summary`: os tipos gerados não dizem o que há nele. */
const summarySchema = z.object({
  orders: count,
  sales_cents: count,
  delivery_fee_cents: count,
  average_ticket_cents: count.nullable(),
  step: z.enum(["hour", "day", "month"]),
  points: z.array(
    z.object({ at: z.string(), orders: count, sales_cents: count }),
  ),
  top_products: z.array(
    z.object({ name: z.string(), quantity: count, sales_cents: count }),
  ),
});

/** Quantas aparecem no início. */
const RECENT = 5;

async function openClient() {
  const env = getSupabaseEnv();
  if (!env) throw new Error("A loja está sem banco.");
  const { supabase } = await createClient(env);
  return supabase;
}

/** Só o código: a mensagem do banco pode citar um cliente. */
const failure = ({ code }: { code?: string }) =>
  new Error(`Não deu para ler as vendas (${code || "sem código"}).`);

/** Os dois dias contam, no fuso do restaurante. Quem soma é o banco. */
export async function readSales({
  from,
  to,
}: {
  from: string;
  to: string;
}): Promise<SalesSummary> {
  const supabase = await openClient();
  const { data, error } = await supabase.rpc("sales_summary", {
    from_day: from,
    to_day: to,
  });
  if (error) throw failure(error);

  const row = summarySchema.parse(data);
  return {
    orders: row.orders,
    salesCents: row.sales_cents,
    deliveryFeeCents: row.delivery_fee_cents,
    averageTicketCents: row.average_ticket_cents,
    step: row.step,
    points: row.points.map(({ at, orders, sales_cents }) => ({
      at,
      orders,
      salesCents: sales_cents,
    })),
    topProducts: row.top_products.map(({ name, quantity, sales_cents }) => ({
      name,
      quantity,
      salesCents: sales_cents,
    })),
  };
}

/** As últimas concluídas, de qualquer dia. */
export async function readRecentSales(): Promise<RecentSale[]> {
  const supabase = await openClient();
  const { data, error } = await supabase
    .from("orders")
    .select(
      "id, number, customer_name, fulfillment, total_cents, delivery_fee_cents, completed_at",
    )
    .eq("status", "completed")
    .order("completed_at", { ascending: false })
    .limit(RECENT);
  if (error) throw failure(error);

  return data.map((row) => ({
    id: row.id,
    number: row.number,
    customerName: row.customer_name,
    fulfillment: row.fulfillment,
    totalCents: row.total_cents,
    deliveryFeeCents: row.delivery_fee_cents,
    // Todo concluído tem a hora: `set_order_status` grava as duas juntas.
    completedAt: row.completed_at!,
  }));
}
