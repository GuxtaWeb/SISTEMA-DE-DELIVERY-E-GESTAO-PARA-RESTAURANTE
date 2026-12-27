import "server-only";
import { z } from "zod";
import type { DayRange } from "@/lib/calculations/finance";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import type { FinanceStep, FinancialSummary } from "@/types/finance";

/* As somas do financeiro, com a sessão do administrador. Sem cache. */

const count = z.number().int().nonnegative();

const sums = {
  gross_cents: count,
  discount_cents: count,
  delivery_fee_cents: count,
  expense_cents: count,
};

/** O jsonb de `financial_summary`: os tipos gerados não dizem o que há nele. */
const summarySchema = z.object({
  completed_orders: count,
  cancelled_orders: count,
  ...sums,
  points: z.array(z.object({ at: z.string(), orders: count, ...sums })),
  payments: z.array(
    z.object({
      method: z.enum(["pix", "cash", "card"]),
      orders: count,
      total_cents: count,
    }),
  ),
  categories: z.array(
    z.object({
      category: z.enum([
        "ingredients",
        "packaging",
        "staff",
        "rent",
        "energy",
        "water",
        "marketing",
        "other",
      ]),
      amount_cents: count,
    }),
  ),
});

const money = (row: Record<keyof typeof sums, number>) => ({
  grossCents: row.gross_cents,
  discountCents: row.discount_cents,
  deliveryFeeCents: row.delivery_fee_cents,
  expenseCents: row.expense_cents,
});

/** Os dois dias contam, no fuso do restaurante. Quem soma é o banco. */
export async function readFinancialSummary({
  from,
  to,
  step,
}: DayRange & { step: FinanceStep }): Promise<FinancialSummary> {
  const env = getSupabaseEnv();
  if (!env) throw new Error("A loja está sem banco.");
  const { supabase } = await createClient(env);

  const { data, error } = await supabase.rpc("financial_summary", {
    from_day: from,
    to_day: to,
    step,
  });
  // Só o código: a mensagem do banco pode citar o que foi lançado.
  if (error) {
    throw new Error(
      `Não deu para ler o financeiro (${error.code || "sem código"}).`,
    );
  }

  const row = summarySchema.parse(data);
  return {
    completedOrders: row.completed_orders,
    cancelledOrders: row.cancelled_orders,
    ...money(row),
    points: row.points.map((point) => ({
      at: point.at,
      orders: point.orders,
      ...money(point),
    })),
    payments: row.payments.map(({ method, orders, total_cents }) => ({
      method,
      orders,
      totalCents: total_cents,
    })),
    categories: row.categories.map(({ category, amount_cents }) => ({
      category,
      amountCents: amount_cents,
    })),
  };
}
