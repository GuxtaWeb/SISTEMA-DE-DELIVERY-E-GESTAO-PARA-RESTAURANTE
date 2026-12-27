// Os relatórios e os arquivos contra o banco local, com mais de 1.000 linhas.
// Usa 2006, que a loja não alcança, e apaga no fim só o que criou.
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { GET } from "@/app/admin/(painel)/financeiro/exportar/route";
import { financeReport } from "@/lib/calculations/finance";
import { readFinancialSummary } from "@/services/panel-finance";
import { readSoldOrders } from "@/services/panel-reports";
import {
  createAccount,
  deleteAccounts,
  removeRole,
  sql,
  visitorClient,
} from "./local-supabase";

type Client = Awaited<ReturnType<typeof createAccount>>;
const session = vi.hoisted(() => ({ client: null as unknown, timeZone: "" }));

vi.mock("@/lib/supabase/env", () => ({ getSupabaseEnv: () => ({ url: "" }) }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ supabase: session.client }),
}));
vi.mock("next/server", async (original) => ({
  ...(await original<object>()),
  connection: async () => {},
}));
vi.mock("@/services/restaurant", () => ({
  getRestaurant: async () => ({ operation: { timeZone: session.timeZone } }),
}));

const run = `relatorios-${randomUUID()}`;
let admin: Client;

const JUNE = { from: "2006-06-01", to: "2006-06-30" };
const SALES = 2302;
const EXPENSES = 1202;

const download = (file: string) =>
  GET(
    new Request(
      `http://localhost/admin/financeiro/exportar?relatorio=${file}&periodo=personalizado&de=${JUNE.from}&ate=${JUNE.to}`,
    ),
  );
async function readRows(file: string) {
  const [, ...lines] = (await (await download(file)).text()).split("\r\n");
  expect(lines.pop()).toBe("");
  return lines.map((line) => line.split(";"));
}
/** "1234,56" em centavos. */
const cents = (cell: string) => Number(cell.replace(",", ""));
const sum = (rows: string[][], column: number) =>
  rows.reduce((total, row) => total + cents(row[column]), 0);

/*
 * 1.500 concluídos no mesmo instante, para o lote cortar no meio de um empate;
 * 800 a um microssegundo um do outro; e quatro nas viradas do mês.
 */
beforeAll(async () => {
  admin = await createAccount("admin");
  session.client = admin;
  session.timeZone = sql(
    "select time_zone from public.restaurant_settings limit 1;",
  ).trim();

  sql(`insert into public.orders (idempotency_key, customer_name, customer_phone, delivery_zone_name,
      address_cep, address_street, address_number, address_neighborhood, fulfillment, payment_method, payment_status,
      status, completed_at, subtotal_cents, discount_cents, delivery_fee_cents, total_cents)
    select gen_random_uuid(), '${run}', '11900000001', 'Centro', '01001000', 'Rua', '1', 'Centro', 'delivery',
      (array['pix', 'cash', 'card'])[1 + n % 3]::public.payment_method,
      (array['paid', 'pending'])[1 + n % 2]::public.payment_status,
      'completed', at, 1000 + 7 * n, n % 90, n % 11 * 50, 1000 + 7 * n - n % 90 + n % 11 * 50
    from (
      select n, '2006-06-10 15:00:00.123456Z'::timestamptz as at from generate_series(1, 1500) as n
      union all
      select n, '2006-06-10 15:00:00.123456Z'::timestamptz + (n - 1500) * interval '1 microsecond'
      from generate_series(1501, 2300) as n
      union all
      select 3000 + position, edge::timestamp at time zone '${session.timeZone}'
      from unnest(array['2006-05-31 23:59:59.999999', '2006-06-01 00:00', '2006-06-30 23:59:59.999999', '2006-07-01 00:00'])
        with ordinality as edges (edge, position)
    ) as t;
    -- Todas com a mesma hora de criação: só o id desempata.
    insert into public.expenses (name, category, amount_cents, spent_on)
    select '${run}', 'rent'::public.expense_category, n, '2006-06-15'::date from generate_series(1, 1200) as n
    union all
    select '${run}', 'water'::public.expense_category, 5000, edge from unnest(array['2006-05-31', '2006-06-01', '2006-06-30', '2006-07-01']::date[]) as edge;`);
});

afterAll(async () => {
  try {
    sql(`delete from public.expenses where name = '${run}';
      delete from public.orders where customer_name = '${run}';`);
  } finally {
    await deleteAccounts();
  }
});

test("o arquivo de vendas tem o período inteiro e soma como a tela", async () => {
  const rows = await readRows("vendas");
  const report = financeReport(
    await readFinancialSummary({ ...JUNE, step: "month" }),
  );

  expect(rows).toHaveLength(SALES);
  expect(new Set(rows.map(([number]) => number)).size).toBe(SALES);
  expect(report.completedOrders).toBe(SALES);
  // O microssegundo de antes da meia-noite é do dia 30, e a meia-noite, do dia 1.
  expect(rows[0][1]).toBe("01/06/2006 00:00");
  expect(rows.at(-1)![1]).toBe("30/06/2006 23:59");

  expect([5, 6, 7, 8].map((column) => sum(rows, column))).toEqual([
    report.grossCents,
    report.discountCents,
    report.salesCents,
    report.deliveryFeeCents,
  ]);
  expect(sum(rows, 9)).toBe(report.salesCents + report.deliveryFeeCents);
});

test("nome e telefone não saem no arquivo", async () => {
  const text = await (await download("vendas")).text();
  expect(text.length).toBeGreaterThan(100_000);
  expect(text).not.toContain(run);
  expect(text).not.toContain("11900000001");
});

test("o arquivo de despesas tem o período inteiro e soma como a tela", async () => {
  const rows = await readRows("despesas");
  const { expenseCents } = await readFinancialSummary({ ...JUNE, step: "month" });

  expect(rows).toHaveLength(EXPENSES);
  // Valores de 1 a 1.200: repetir ou pular uma linha apareceria aqui.
  const rent = rows.filter(([, , category]) => category === "Aluguel");
  expect(new Set(rent.map((row) => cents(row[3]))).size).toBe(1200);
  expect(sum(rows, 3)).toBe(expenseCents);
  expect([rows[0][0], rows.at(-1)![0]]).toEqual(["01/06/2006", "30/06/2006"]);
});

test("o resumo traz os indicadores do período e do anterior", async () => {
  const rows = await readRows("resumo");
  const [june, may] = await Promise.all(
    [JUNE, { from: "2006-05-01", to: "2006-05-31" }].map(async (range) =>
      financeReport(await readFinancialSummary({ ...range, step: "month" })),
    ),
  );
  const row = (name: string) => rows.find(([first]) => first === name)!;

  expect(row("Vendas concluídas").slice(1, 3)).toEqual([String(SALES), "1"]);
  for (const [name, key] of [
    ["Receita de vendas", "salesCents"],
    ["Resultado operacional estimado", "operatingResultCents"],
  ] as const) {
    expect(row(name).slice(1, 4).map(cents)).toEqual([
      june[key],
      may[key],
      june[key] - may[key],
    ]);
  }
});

test("de 50 em 50, sem repetir nem pular nos empates", async () => {
  const ask = { ...JUNE, timeZone: session.timeZone };
  const numbers = new Set<number>();
  for (let page = 1; page <= 47; page += 1) {
    const { sales, count } = await readSoldOrders({ ...ask, page });
    expect(count).toBe(SALES);
    expect(sales).toHaveLength(page < 47 ? 50 : 2);
    for (const { number } of sales) numbers.add(number);
  }
  expect(numbers.size).toBe(SALES);

  // A página que não existe mais é a última que existe.
  for (const page of [48, 900]) {
    expect(await readSoldOrders({ ...ask, page })).toMatchObject({ page: 47 });
  }
}, 60_000);

test.each(["visitante", "conta comum", "ex-administrador"])(
  "%s é desviado para a entrada, e nenhum dado sai",
  async (who) => {
    const account =
      who === "visitante"
        ? visitorClient()
        : await createAccount(who === "conta comum" ? undefined : "admin");
    if (who === "ex-administrador") await removeRole(account);
    session.client = account;
    try {
      for (const file of ["vendas", "despesas", "resumo"]) {
        await expect(download(file)).rejects.toMatchObject({
          digest: expect.stringMatching(/^NEXT_REDIRECT;.*\/admin\/login/),
        });
      }
    } finally {
      session.client = admin;
    }
  },
);

test("quem perde o papel no meio não recebe um arquivo cortado", async () => {
  const leaving = await createAccount("admin");
  session.client = leaving;
  try {
    const response = await download("vendas");
    expect(response.status).toBe(200);
    await removeRole(leaving);
    await expect(response.text()).rejects.toThrow("O relatório parou no meio.");
  } finally {
    session.client = admin;
  }
});
