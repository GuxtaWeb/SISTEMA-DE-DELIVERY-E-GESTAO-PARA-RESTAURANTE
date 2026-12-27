import { beforeEach, expect, test, vi } from "vitest";
import { readFinancialSummary } from "./panel-finance";

const fake = vi.hoisted(() => ({ rpc: vi.fn() }));

vi.mock("@/lib/supabase/env", () => ({ getSupabaseEnv: () => ({ url: "" }) }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ supabase: { rpc: fake.rpc } }),
}));

const row = {
  completed_orders: 2,
  cancelled_orders: 1,
  gross_cents: 7000,
  discount_cents: 1000,
  delivery_fee_cents: 800,
  expense_cents: 2000,
  points: [
    {
      at: "2026-12-21",
      orders: 2,
      gross_cents: 7000,
      discount_cents: 1000,
      delivery_fee_cents: 800,
      expense_cents: 2000,
    },
  ],
  payments: [{ method: "pix", orders: 2, total_cents: 6800 }],
  categories: [{ category: "rent", amount_cents: 2000 }],
};
const asked = { from: "2026-12-24", to: "2026-12-26", step: "week" } as const;

beforeEach(() => {
  fake.rpc.mockReset().mockResolvedValue({ data: row, error: null });
});

test("as somas do período, como o banco somou", async () => {
  expect(await readFinancialSummary(asked)).toEqual({
    completedOrders: 2,
    cancelledOrders: 1,
    grossCents: 7000,
    discountCents: 1000,
    deliveryFeeCents: 800,
    expenseCents: 2000,
    points: [
      {
        at: "2026-12-21",
        orders: 2,
        grossCents: 7000,
        discountCents: 1000,
        deliveryFeeCents: 800,
        expenseCents: 2000,
      },
    ],
    payments: [{ method: "pix", orders: 2, totalCents: 6800 }],
    categories: [{ category: "rent", amountCents: 2000 }],
  });
  expect(fake.rpc).toHaveBeenCalledWith("financial_summary", {
    from_day: "2026-12-24",
    to_day: "2026-12-26",
    step: "week",
  });
});

test.each([
  ["valor em texto", { ...row, gross_cents: "7000" }],
  ["soma que falta", { ...row, expense_cents: undefined }],
  ["categoria nova", { ...row, categories: [{ category: "x", amount_cents: 1 }] }],
  ["nada", null],
])("resposta em outro formato não vira número: %s", async (_, data) => {
  fake.rpc.mockResolvedValue({ data, error: null });
  await expect(readFinancialSummary(asked)).rejects.toThrow();
});

test("a falha leva só o código: a mensagem do banco pode citar uma despesa", async () => {
  fake.rpc.mockResolvedValue({
    data: null,
    error: { code: "57014", message: "demorou no aluguel" },
  });
  await expect(readFinancialSummary(asked)).rejects.toThrow(
    /^Não deu para ler o financeiro \(57014\)\.$/,
  );
});
