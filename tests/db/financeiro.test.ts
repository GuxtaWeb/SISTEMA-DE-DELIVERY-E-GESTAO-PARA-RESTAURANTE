// Despesas e somas do financeiro pela API, no banco local. Usa 2003, que a loja não
// alcança, e apaga no fim só o que criou.
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import {
  financeReport,
  sumFinance,
  type FinanceSums,
} from "@/lib/calculations/finance";
import type { Database } from "@/types/database";
import {
  createAccount,
  deleteAccounts,
  removeRole,
  serviceClient,
  sql,
  visitorClient,
} from "./local-supabase";

type Client = ReturnType<typeof visitorClient>;
type Expense = Database["public"]["Tables"]["expenses"]["Insert"];

const run = `financeiro-${randomUUID()}`;
const expense = (extra: object = {}): Expense => ({
  id: randomUUID(),
  name: run,
  category: "other",
  amount_cents: 1000,
  spent_on: "2003-01-15",
  ...extra,
});

let admin: Client;

beforeAll(async () => {
  admin = await createAccount("admin");
});

afterAll(async () => {
  try {
    sql(`delete from public.expenses where name = '${run}';
      delete from public.orders where customer_name = '${run}';`);
  } finally {
    await deleteAccounts();
  }
});

/** Todas as despesas do banco, vistas por fora da API. */
const snapshot = () =>
  sql("select coalesce(jsonb_agg(t order by id), '[]') from public.expenses t;");

describe("despesas", () => {
  test("o administrador cria, lê, edita e apaga", async () => {
    const row = expense({ category: "rent", description: "Loja" });
    const mine = () => admin.from("expenses");

    const created = await mine().insert(row).select().single();
    expect(created.error).toBeNull();
    expect(created.data).toMatchObject(row);

    // O mesmo id de novo não cria outra.
    expect((await mine().insert(row)).error?.code).toBe("23505");

    const edited = await mine()
      .update({ amount_cents: 2500, description: null })
      .eq("id", row.id!)
      .select();
    expect(edited.data).toMatchObject([
      { ...row, amount_cents: 2500, description: null },
    ]);

    const removed = await mine().delete().eq("id", row.id!).select("id");
    expect(removed.data).toEqual([{ id: row.id }]);
    expect((await mine().select().eq("id", row.id!)).data).toEqual([]);
  });

  test.each([
    ["nome vazio", { name: "" }, "23514"],
    ["nome só de espaços", { name: "   " }, "23514"],
    ["nome de 81 letras", { name: "a".repeat(81) }, "23514"],
    ["valor zero", { amount_cents: 0 }, "23514"],
    ["valor negativo", { amount_cents: -1 }, "23514"],
    ["valor quebrado", { amount_cents: 10.5 }, "22P02"],
    ["categoria que não existe", { category: "impostos" }, "22P02"],
    ["data antes de 2000", { spent_on: "1999-12-31" }, "23514"],
    ["data depois de 2099", { spent_on: "2100-01-01" }, "23514"],
  ])("recusa %s ao criar e ao editar", async (_, wrong, code) => {
    const good = expense();
    expect((await admin.from("expenses").insert(good)).error).toBeNull();
    const before = snapshot();

    const created = await admin.from("expenses").insert(expense(wrong));
    const edited = await admin
      .from("expenses")
      .update(wrong as Partial<Expense>)
      .eq("id", good.id!);

    expect([created.error?.code, edited.error?.code]).toEqual([code, code]);
    expect(snapshot()).toBe(before);
  });
});

describe.each([
  ["visitante", async () => visitorClient(), true],
  ["conta comum", () => createAccount(), false],
  [
    "ex-administrador com a sessão aberta",
    async () => {
      const client = await createAccount("admin");
      await removeRole(client);
      return client;
    },
    false,
  ],
  ["chave secreta", async () => serviceClient(), true],
])("%s", (_, signIn, noGrant) => {
  test("é recusado nas quatro operações e na soma", async () => {
    const row = expense();
    expect((await admin.from("expenses").insert(row)).error).toBeNull();
    const before = snapshot();
    const client = await signIn();
    const table = () => client.from("expenses");

    const created = await table().insert(expense());
    const summed = await client.rpc("financial_summary", {
      from_day: "2003-01-01",
      to_day: "2003-01-31",
      step: "day",
    });
    expect([created.error?.code, summed.error?.code]).toEqual(["42501", "42501"]);
    expect(summed.data).toBeNull();

    for (const attempt of [
      table().select(),
      table().update({ amount_cents: 1 }).eq("id", row.id!).select(),
      table().delete().eq("id", row.id!).select(),
      // Sem pedir as linhas de volta, a leitura não ajuda a recusar.
      table().delete().eq("id", row.id!),
    ]) {
      const { data, error } = await attempt;
      // Sem privilégio, o banco nega; com sessão, a política não alcança linha nenhuma.
      expect(error?.code).toBe(noGrant ? "42501" : undefined);
      expect(data ?? []).toEqual([]);
    }
    expect(snapshot()).toBe(before);
  });
});

/* A mesma conta no banco e em TypeScript, com o resultado também escrito à mão. */
describe("financial_summary e sumFinance", () => {
  const BIG = 2_147_483_647;
  // situação, conclusão, cancelamento, bruto, desconto, taxa. São Paulo está em -03 em junho.
  const orders: [string, string | null, string | null, number, number, number][] = [
    ["completed", "2003-06-24T15:00:00Z", null, 7000, 1000, 800], // o exemplo da arquitetura
    ["completed", "2003-06-26T02:59:59.999999Z", null, 100, 0, 10], // 25/06, 23h59
    ["completed", "2003-06-26T03:00:00Z", null, 200, 50, 20], // 26/06, 0h
    ["cancelled", null, "2003-06-26T02:59:00Z", 9999, 0, 0],
    ["cancelled", "2003-06-25T15:00:00Z", "2003-06-26T03:00:00Z", 9999, 0, 0],
    ["pending", null, null, 9999, 0, 0],
    // Voltou uma etapa: a data que sobrou não faz dela uma venda.
    ["out", "2003-06-25T15:00:00Z", "2003-06-25T15:00:00Z", 9999, 0, 0],
    // Horário de verão: 19/10/2003 teve 23 horas.
    ["completed", "2003-10-19T02:59:59Z", null, 1, 0, 0],
    ["completed", "2003-10-19T03:00:00Z", null, 10, 0, 0],
    ["completed", "2003-10-20T01:59:59Z", null, 100, 0, 0],
    ["completed", "2003-10-20T02:00:00Z", null, 1000, 0, 0],
    ["completed", "2003-12-31T15:00:00Z", null, BIG, 1, 0],
    ["completed", "2003-12-31T16:00:00Z", null, BIG, 0, 0],
  ];
  const expenses: [string, number][] = [
    ["2003-06-23", 1],
    ["2003-06-24", 2500],
    ["2003-06-25", 10],
    ["2003-06-26", 100],
    ["2003-12-31", BIG],
    ["2003-12-31", BIG],
  ];

  beforeAll(async () => {
    sql(`insert into public.orders (idempotency_key, customer_name, customer_phone, delivery_zone_name,
        address_cep, address_street, address_number, address_neighborhood, fulfillment, payment_method,
        status, completed_at, cancelled_at, subtotal_cents, discount_cents, delivery_fee_cents, total_cents)
      select gen_random_uuid(), '${run}', '11900000001', 'Centro', '01001000', 'Rua', '1', 'Centro', 'delivery',
        'pix', (o->>0)::public.order_status, (o->>1)::timestamptz, (o->>2)::timestamptz,
        (o->>3)::int, (o->>4)::int, (o->>5)::int, (o->>3)::int - (o->>4)::int + (o->>5)::int
      from jsonb_array_elements('${JSON.stringify(orders)}') as o;`);
    const { error } = await admin
      .from("expenses")
      .insert(
        expenses.map(([spent_on, amount_cents]) => expense({ spent_on, amount_cents })),
      );
    expect(error).toBeNull();
  });

  /** As linhas como a API as devolve, com os microssegundos do Postgres. */
  async function sumRows(from: string, to: string) {
    const sold = await admin.from("orders").select("*").eq("customer_name", run);
    const spent = await admin.from("expenses").select("*").eq("name", run);
    const settings = await admin
      .from("restaurant_settings")
      .select("time_zone")
      .single();
    expect(sold.data).toHaveLength(orders.length);

    return sumFinance({
      orders: sold.data!.map((row) => ({
        status: row.status,
        completedAt: row.completed_at,
        cancelledAt: row.cancelled_at,
        subtotalCents: row.subtotal_cents,
        discountCents: row.discount_cents,
        deliveryFeeCents: row.delivery_fee_cents,
      })),
      expenses: spent.data!.map((row) => ({
        amountCents: row.amount_cents,
        spentOn: row.spent_on,
      })),
      period: { from, to },
      timeZone: settings.data!.time_zone,
    });
  }

  async function sumInDatabase(from: string, to: string, step: string) {
    const { data, error } = await admin.rpc("financial_summary", {
      from_day: from,
      to_day: to,
      step,
    });
    expect(error).toBeNull();
    const row = data as Record<string, number>;
    return {
      completedOrders: row.completed_orders,
      cancelledOrders: row.cancelled_orders,
      grossCents: row.gross_cents,
      discountCents: row.discount_cents,
      deliveryFeeCents: row.delivery_fee_cents,
      expenseCents: row.expense_cents,
    } as FinanceSums;
  }

  // vendas, cancelados, bruto, descontos, taxas, despesas
  test.each([
    ["o exemplo da arquitetura", "2003-06-24", "2003-06-24", [1, 0, 7000, 1000, 800, 2500]],
    ["até 23h59", "2003-06-25", "2003-06-25", [1, 1, 100, 0, 10, 10]],
    ["a partir da 0h", "2003-06-26", "2003-06-26", [1, 1, 200, 50, 20, 100]],
    ["o mês, com cancelado e pendente", "2003-06-01", "2003-06-30", [3, 2, 7300, 1050, 830, 2611]],
    ["o dia de 23 horas", "2003-10-19", "2003-10-19", [2, 0, 110, 0, 0, 0]],
    ["o dia seguinte a ele", "2003-10-20", "2003-10-20", [1, 0, 1000, 0, 0, 0]],
    ["valores grandes", "2003-12-31", "2003-12-31", [2, 0, 2 * BIG, 1, 0, 2 * BIG]],
    ["o ano", "2003-01-01", "2003-12-31", [9, 2, 2 * BIG + 8411, 1051, 830, 2 * BIG + 2611]],
    ["período vazio", "2003-03-01", "2003-03-31", [0, 0, 0, 0, 0, 0]],
  ])("%s", async (_, from, to, expected) => {
    // Só no ano: despesas de prova dos outros testes ficam em janeiro.
    sql(`delete from public.expenses where name = '${run}' and spent_on = '2003-01-15';`);
    const [completedOrders, cancelledOrders, grossCents, discountCents, deliveryFeeCents, expenseCents] = expected;
    const byHand = {
      completedOrders,
      cancelledOrders,
      grossCents,
      discountCents,
      deliveryFeeCents,
      expenseCents,
    };

    expect(await sumRows(from, to)).toEqual(byHand);
    for (const step of ["day", "week", "month"]) {
      expect(await sumInDatabase(from, to, step), step).toEqual(byHand);
    }
  });

  test("a conta do papel sai das somas do banco", async () => {
    const day = "2003-06-24";
    expect(
      financeReport(await sumInDatabase(day, day, "day")),
    ).toMatchObject({
      salesCents: 6000,
      averageTicketCents: 6000,
      operatingResultCents: 4300,
    });
  });
});
