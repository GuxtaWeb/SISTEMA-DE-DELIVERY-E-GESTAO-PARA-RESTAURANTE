import "server-only";
import { z } from "zod";
import { expensePageCount, EXPENSES_PER_PAGE } from "@/lib/panel/expenses";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { expenseCategories } from "@/lib/validations/expense";
import type { Expense, ExpenseCategory } from "@/types/finance";
import type { Cents } from "@/types/order";

/* As despesas do painel, com a sessão do administrador. Sem cache. */

type Filter = {
  from: string;
  to: string;
  /** Nulo são todas. */
  category: ExpenseCategory | null;
};

const COLUMNS = "id, name, category, amount_cents, spent_on, description";
/**
 * A recusa do PostgREST à página que começa além do total. A que começa bem no
 * total ele devolve vazia, sem erro.
 */
const PAST_THE_END = "PGRST103";

const cents = z.number().int().nonnegative();

/** Do jsonb de `financial_summary`, só o que esta tela usa. */
const totalSchema = z.object({
  expense_cents: cents,
  categories: z.array(
    z.object({ category: z.enum(expenseCategories), amount_cents: cents }),
  ),
});

async function openClient() {
  const env = getSupabaseEnv();
  if (!env) throw new Error("A loja está sem banco.");
  const { supabase } = await createClient(env);
  return supabase;
}

/** Só o código: a mensagem do banco pode citar a despesa. */
const failure = ({ code }: { code?: string }) =>
  new Error(`Não deu para ler as despesas (${code || "sem código"}).`);

function toExpense(row: {
  id: string;
  name: string;
  category: ExpenseCategory;
  amount_cents: number;
  spent_on: string;
  description: string | null;
}): Expense {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    amountCents: row.amount_cents,
    spentOn: row.spent_on,
    description: row.description,
  };
}

/**
 * Uma página, da mais recente para a mais antiga. Se a pedida não existe mais
 * (apagou-se a única despesa dela), vem a última que existe.
 */
export async function readExpenses({
  page,
  ...filter
}: Filter & { page: number }): Promise<{
  expenses: Expense[];
  /** Quantas há no filtro inteiro. */
  count: number;
  page: number;
}> {
  const supabase = await openClient();
  const select = (head: boolean) => {
    const query = supabase
      .from("expenses")
      .select(COLUMNS, { count: "exact", head })
      .gte("spent_on", filter.from)
      .lte("spent_on", filter.to);
    return filter.category ? query.eq("category", filter.category) : query;
  };

  const start = (page - 1) * EXPENSES_PER_PAGE;
  const { data, count, error } = await select(false)
    .order("spent_on", { ascending: false })
    .order("created_at", { ascending: false })
    // O desempate: sem ele, uma linha poderia sair em duas páginas.
    .order("id")
    .range(start, start + EXPENSES_PER_PAGE - 1);

  if (error ? error.code === PAST_THE_END : page > 1 && data.length === 0) {
    const found = await select(true);
    if (found.error) throw failure(found.error);
    const last = expensePageCount(found.count ?? 0);
    if (last < page) return readExpenses({ ...filter, page: last });
  }
  if (error) throw failure(error);
  return { expenses: data.map(toExpense), count: count ?? 0, page };
}

/** O total do filtro inteiro, somado pelo banco: a lista vem em páginas. */
export async function readExpenseTotal({
  from,
  to,
  category,
}: Filter): Promise<Cents> {
  const supabase = await openClient();
  const { data, error } = await supabase.rpc("financial_summary", {
    from_day: from,
    to_day: to,
    step: "month",
  });
  if (error) throw failure(error);

  const row = totalSchema.parse(data);
  if (!category) return row.expense_cents;
  // Só vêm as categorias com despesa.
  return (
    row.categories.find((each) => each.category === category)?.amount_cents ?? 0
  );
}

export async function readExpense(id: string): Promise<Expense | null> {
  const supabase = await openClient();
  const { data, error } = await supabase
    .from("expenses")
    .select(COLUMNS)
    .eq("id", id)
    .maybeSingle();
  if (error) throw failure(error);
  return data && toExpense(data);
}
