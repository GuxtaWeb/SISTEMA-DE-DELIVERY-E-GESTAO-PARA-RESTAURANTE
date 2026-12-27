import "server-only";
import type { DayRange } from "@/lib/calculations/finance";
import { nextDay, startOfDay } from "@/lib/orders/day";
import { salePageCount, SALES_PER_PAGE } from "@/lib/panel/reports";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import type { Expense, SoldOrder } from "@/types/finance";
import type { OrderFulfillment, PaymentStatus } from "@/types/order";
import type { PaymentMethod } from "@/types/restaurant";

/* As listas dos relatórios, com a sessão do administrador. Sem cache. */

type SalesPeriod = DayRange & { timeZone: string };

/** O teto do PostgREST. Se o servidor devolver menos, a leitura continua. */
const BATCH = 1000;
/** A recusa do PostgREST à página que começa além do total. */
const PAST_THE_END = "PGRST103";

const SALE_COLUMNS =
  "id, number, completed_at, fulfillment, payment_method, payment_status, subtotal_cents, discount_cents, delivery_fee_cents, total_cents";
const EXPENSE_COLUMNS =
  "id, name, category, amount_cents, spent_on, description, created_at";

async function openClient() {
  const env = getSupabaseEnv();
  if (!env) throw new Error("A loja está sem banco.");
  const { supabase } = await createClient(env);
  return supabase;
}

type Client = Awaited<ReturnType<typeof openClient>>;

/** Só o código: a mensagem do banco pode citar o que foi lançado. */
const failure = (what: string, { code }: { code?: string }) =>
  new Error(`Não deu para ler ${what} (${code || "sem código"}).`);

const salesFailure = (error: { code?: string }) => failure("as vendas", error);

function toSale(row: {
  id: string;
  number: number;
  completed_at: string | null;
  fulfillment: OrderFulfillment;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  subtotal_cents: number;
  discount_cents: number;
  delivery_fee_cents: number;
  total_cents: number;
}): SoldOrder {
  return {
    id: row.id,
    number: row.number,
    // Todo concluído tem a hora: `set_order_status` grava as duas juntas.
    completedAt: row.completed_at!,
    fulfillment: row.fulfillment,
    paymentMethod: row.payment_method,
    paymentStatus: row.payment_status,
    grossCents: row.subtotal_cents,
    discountCents: row.discount_cents,
    deliveryFeeCents: row.delivery_fee_cents,
    totalCents: row.total_cents,
  };
}

/** As concluídas do período: as mesmas que `financial_summary` soma. */
function selectSales(
  supabase: Client,
  { from, to, timeZone }: SalesPeriod,
  options?: { count: "exact"; head: boolean },
) {
  return supabase
    .from("orders")
    .select(SALE_COLUMNS, options)
    .eq("status", "completed")
    .gte("completed_at", startOfDay(from, timeZone).toISOString())
    .lt("completed_at", startOfDay(nextDay(to), timeZone).toISOString());
}

/**
 * Uma página, da mais recente para a mais antiga. Se a pedida não existe mais,
 * vem a última que existe.
 */
export async function readSoldOrders({
  page,
  ...period
}: SalesPeriod & { page: number }): Promise<{
  sales: SoldOrder[];
  /** Quantas há no período inteiro. */
  count: number;
  page: number;
}> {
  const supabase = await openClient();
  const start = (page - 1) * SALES_PER_PAGE;
  const { data, count, error } = await selectSales(supabase, period, {
    count: "exact",
    head: false,
  })
    .order("completed_at", { ascending: false })
    // O desempate: sem ele, uma linha poderia sair em duas páginas.
    .order("id", { ascending: false })
    .range(start, start + SALES_PER_PAGE - 1);

  if (error ? error.code === PAST_THE_END : page > 1 && data.length === 0) {
    const found = await selectSales(supabase, period, {
      count: "exact",
      head: true,
    });
    if (found.error) throw salesFailure(found.error);
    const last = salePageCount(found.count ?? 0);
    if (last < page) return readSoldOrders({ ...period, page: last });
  }
  if (error) throw salesFailure(error);
  return { sales: data.map(toSale), count: count ?? 0, page };
}

/**
 * Lê até vir um lote vazio, sempre a partir da última linha recebida: contar
 * linhas pularia ou repetiria se algo mudasse no meio.
 */
async function* readAllFrom<Row>(
  supabase: Client,
  readAfter: (last: Row | null) => Promise<Row[]>,
): AsyncGenerator<Row[]> {
  let last: Row | null = null;
  while (true) {
    const rows: Row[] = await readAfter(last);
    if (rows.length === 0) break;
    yield rows;
    last = rows[rows.length - 1];
  }

  // Para quem perdeu o papel no meio, a RLS também devolve vazio, sem erro: só
  // acabou mesmo se ainda é administrador.
  const { data, error } = await supabase
    .from("profiles")
    .select("role")
    .eq("role", "admin")
    .limit(1);
  if (error) throw failure("o acesso", error);
  if (data.length === 0) throw failure("o acesso", { code: "42501" });
}

/** Todas as vendas do período, em lotes, da mais antiga para a mais nova. */
export async function* readAllSales(
  period: SalesPeriod,
): AsyncGenerator<SoldOrder[]> {
  const supabase = await openClient();
  yield* readAllFrom<SoldOrder>(supabase, async (last) => {
    const query = selectSales(supabase, period);
    const { data, error } = await (last
      ? query.or(
          // O texto que veio do banco: `Date` perderia os microssegundos.
          `completed_at.gt."${last.completedAt}",and(completed_at.eq."${last.completedAt}",id.gt.${last.id})`,
        )
      : query
    )
      .order("completed_at")
      .order("id")
      .limit(BATCH);
    if (error) throw salesFailure(error);
    return data.map(toSale);
  });
}

/** Todas as despesas do período, em lotes, da mais antiga para a mais nova. */
export async function* readAllExpenses({
  from,
  to,
}: DayRange): AsyncGenerator<Expense[]> {
  const supabase = await openClient();
  yield* readAllFrom<Expense & { createdAt: string }>(
    supabase,
    async (last) => {
      const query = supabase
        .from("expenses")
        .select(EXPENSE_COLUMNS)
        .gte("spent_on", from)
        .lte("spent_on", to);
      const { data, error } = await (last
        ? query.or(
            [
              `spent_on.gt.${last.spentOn}`,
              `and(spent_on.eq.${last.spentOn},created_at.gt."${last.createdAt}")`,
              `and(spent_on.eq.${last.spentOn},created_at.eq."${last.createdAt}",id.gt.${last.id})`,
            ].join(","),
          )
        : query
      )
        .order("spent_on")
        .order("created_at")
        .order("id")
        .limit(BATCH);
      if (error) throw failure("as despesas", error);
      return data.map((row) => ({
        id: row.id,
        name: row.name,
        category: row.category,
        amountCents: row.amount_cents,
        spentOn: row.spent_on,
        description: row.description,
        createdAt: row.created_at,
      }));
    },
  );
}
