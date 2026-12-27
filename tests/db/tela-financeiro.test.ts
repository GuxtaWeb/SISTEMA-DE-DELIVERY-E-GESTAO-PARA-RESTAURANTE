// As leituras da tela do financeiro contra o banco local, com a conta feita à mão.
// Usa 2005, que a loja não alcança, e apaga no fim só o que criou.
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { compare, financeReport } from "@/lib/calculations/finance";
import { readFinanceView } from "@/lib/panel/finance-view";
import { readFinancialSummary } from "@/services/panel-finance";
import { createAccount, deleteAccounts, sql } from "./local-supabase";

type Client = Awaited<ReturnType<typeof createAccount>>;
const session = vi.hoisted(() => ({ client: null as unknown }));

vi.mock("@/lib/supabase/env", () => ({ getSupabaseEnv: () => ({ url: "" }) }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ supabase: session.client }),
}));

const run = `tela-financeiro-${randomUUID()}`;
let admin: Client;

// situação, dia, pagamento, bruto, desconto, taxa
const orders = [
  ["completed", "2005-05-10", "pix", 5000, 0, 500],
  ["completed", "2005-06-10", "pix", 7000, 1000, 800],
  ["completed", "2005-06-20", "cash", 3000, 0, 0],
  ["cancelled", "2005-06-20", "cash", 9999, 0, 0],
];
// Maio fica no vermelho: 50 + 5 − 100 = −45.
const expenses = [
  ["2005-05-31", "rent", 10_000],
  ["2005-06-05", "rent", 2000],
  ["2005-06-30", "ingredients", 500],
];

beforeAll(async () => {
  admin = await createAccount("admin");
  sql(`insert into public.orders (idempotency_key, customer_name, customer_phone, delivery_zone_name,
      address_cep, address_street, address_number, address_neighborhood, fulfillment, payment_method,
      status, completed_at, cancelled_at, subtotal_cents, discount_cents, delivery_fee_cents, total_cents)
    select gen_random_uuid(), '${run}', '11900000001', 'Centro', '01001000', 'Rua', '1', 'Centro', 'delivery',
      (o->>2)::public.payment_method, (o->>0)::public.order_status,
      case when o->>0 = 'completed' then at end, case when o->>0 = 'cancelled' then at end,
      (o->>3)::int, (o->>4)::int, (o->>5)::int, (o->>3)::int - (o->>4)::int + (o->>5)::int
    from jsonb_array_elements('${JSON.stringify(orders)}') as o,
      lateral (select ((o->>1) || 'T15:00:00Z')::timestamptz as at) as t;
    insert into public.expenses (id, name, category, amount_cents, spent_on)
    select gen_random_uuid(), '${run}', (e->>1)::public.expense_category, (e->>2)::int, (e->>0)::date
    from jsonb_array_elements('${JSON.stringify(expenses)}') as e;`);
});

afterAll(async () => {
  try {
    sql(`delete from public.expenses where name = '${run}';
      delete from public.orders where customer_name = '${run}';`);
  } finally {
    await deleteAccounts();
  }
});

test("junho contra maio, do endereço da página até o resultado", async () => {
  session.client = admin;
  const { period, comparison, step } = readFinanceView(
    { periodo: "personalizado", de: "2005-06-01", ate: "2005-06-30", por: "semana" },
    "2026-12-26",
  );
  const june = await readFinancialSummary({ ...period, step });
  const may = await readFinancialSummary({ ...comparison!, step: "month" });

  expect(financeReport(june)).toMatchObject({
    completedOrders: 2,
    cancelledOrders: 1,
    grossCents: 10_000,
    discountCents: 1000,
    salesCents: 9000,
    deliveryFeeCents: 800,
    expenseCents: 2500,
    averageTicketCents: 4500,
    operatingResultCents: 7300,
  });
  expect(comparison).toEqual({
    from: "2005-05-01",
    to: "2005-05-31",
    isChosen: false,
  });
  expect(financeReport(may).operatingResultCents).toBe(-4500);
  expect(compare(7300, -4500).differenceCents).toBe(11_800);

  // 01/06/2005 foi quarta: a primeira semana começa na segunda, ainda em maio.
  expect(june.points.map(({ at }) => at)).toEqual([
    "2005-05-30",
    "2005-06-06",
    "2005-06-13",
    "2005-06-20",
    "2005-06-27",
  ]);
  // A despesa de 31/05 está na mesma semana, mas fora do período.
  expect(june.points[0].expenseCents).toBe(2000);
  expect(june.payments).toEqual(
    expect.arrayContaining([
      { method: "pix", orders: 1, totalCents: 6800 },
      { method: "cash", orders: 1, totalCents: 3000 },
    ]),
  );
  expect(june.categories).toEqual(
    expect.arrayContaining([
      { category: "rent", amountCents: 2000 },
      { category: "ingredients", amountCents: 500 },
    ]),
  );
});

test("conta sem papel de administrador recebe erro, não zeros", async () => {
  session.client = await createAccount();
  await expect(
    readFinancialSummary({ from: "2005-06-01", to: "2005-06-30", step: "day" }),
  ).rejects.toThrow("(42501)");
});
