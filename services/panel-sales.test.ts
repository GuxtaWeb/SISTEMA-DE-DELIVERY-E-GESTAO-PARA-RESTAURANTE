import { beforeEach, expect, test, vi } from "vitest";
import { readRecentSales, readSales } from "./panel-sales";

const fake = vi.hoisted(() => ({ rpc: vi.fn(), select: vi.fn() }));

vi.mock("@/lib/supabase/env", () => ({ getSupabaseEnv: () => ({ url: "" }) }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    supabase: {
      rpc: fake.rpc,
      from: () => {
        const query = {
          select: () => query,
          eq: () => query,
          order: () => query,
          limit: fake.select,
        };
        return query;
      },
    },
  }),
}));

const summary = {
  orders: 2,
  sales_cents: 9001,
  delivery_fee_cents: 800,
  average_ticket_cents: 4501,
  step: "day",
  points: [
    { at: "2026-12-23", orders: 0, sales_cents: 0 },
    { at: "2026-12-24", orders: 2, sales_cents: 9001 },
  ],
  top_products: [{ name: "Lanche", quantity: 3, sales_cents: 9001 }],
};

beforeEach(() => {
  fake.rpc.mockReset().mockResolvedValue({ data: summary, error: null });
  fake.select.mockReset();
});

test("as vendas do período, como o banco somou", async () => {
  expect(await readSales({ from: "2026-12-23", to: "2026-12-24" })).toEqual({
    orders: 2,
    salesCents: 9001,
    deliveryFeeCents: 800,
    averageTicketCents: 4501,
    step: "day",
    points: [
      { at: "2026-12-23", orders: 0, salesCents: 0 },
      { at: "2026-12-24", orders: 2, salesCents: 9001 },
    ],
    topProducts: [{ name: "Lanche", quantity: 3, salesCents: 9001 }],
  });
  expect(fake.rpc).toHaveBeenCalledWith("sales_summary", {
    from_day: "2026-12-23",
    to_day: "2026-12-24",
  });
});

test("sem venda, o ticket médio é nulo", async () => {
  fake.rpc.mockResolvedValue({
    data: { ...summary, orders: 0, average_ticket_cents: null },
    error: null,
  });

  const sales = await readSales({ from: "2026-12-24", to: "2026-12-24" });
  expect(sales.averageTicketCents).toBeNull();
});

test("resposta em outro formato não vira número na tela", async () => {
  fake.rpc.mockResolvedValue({
    data: { ...summary, sales_cents: "9001" },
    error: null,
  });

  await expect(
    readSales({ from: "2026-12-24", to: "2026-12-24" }),
  ).rejects.toThrow();
});

test("vendas recentes", async () => {
  fake.select.mockResolvedValue({
    data: [
      {
        id: "a",
        number: 7,
        customer_name: "Ana",
        fulfillment: "pickup",
        total_cents: 3000,
        delivery_fee_cents: 0,
        completed_at: "2026-12-24T12:00:00+00:00",
      },
    ],
    error: null,
  });

  expect(await readRecentSales()).toEqual([
    {
      id: "a",
      number: 7,
      customerName: "Ana",
      fulfillment: "pickup",
      totalCents: 3000,
      deliveryFeeCents: 0,
      completedAt: "2026-12-24T12:00:00+00:00",
    },
  ]);
});

test("a falha leva só o código: a mensagem do banco pode citar um cliente", async () => {
  const error = { code: "57014", message: "demorou para Ana" };
  fake.rpc.mockResolvedValue({ data: null, error });
  fake.select.mockResolvedValue({ data: null, error });

  await expect(
    readSales({ from: "2026-12-24", to: "2026-12-24" }),
  ).rejects.toThrow(/^Não deu para ler as vendas \(57014\)\.$/);
  await expect(readRecentSales()).rejects.toThrow(
    /^Não deu para ler as vendas \(57014\)\.$/,
  );
});
