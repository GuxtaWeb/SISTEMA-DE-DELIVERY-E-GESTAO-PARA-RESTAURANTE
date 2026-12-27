// O que o banco local não provoca: a falha e o formato inesperado.
import { beforeEach, expect, test, vi } from "vitest";
import { readExpense, readExpenses, readExpenseTotal } from "./panel-expenses";

const fake = vi.hoisted(() => ({ rpc: vi.fn(), one: vi.fn(), range: vi.fn() }));

vi.mock("@/lib/supabase/env", () => ({ getSupabaseEnv: () => ({ url: "" }) }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    supabase: {
      rpc: fake.rpc,
      from: () => {
        const query = {
          select: () => query,
          gte: () => query,
          lte: () => query,
          eq: () => query,
          order: () => query,
          range: fake.range,
          maybeSingle: fake.one,
        };
        return query;
      },
    },
  }),
}));

const asked = { from: "2026-12-01", to: "2026-12-26", category: null };
const summary = {
  expense_cents: 5000,
  categories: [{ category: "rent", amount_cents: 5000 }],
};

beforeEach(() => {
  vi.resetAllMocks();
  fake.rpc.mockResolvedValue({ data: summary, error: null });
});

test("o total é o do banco; categoria que não veio é zero", async () => {
  expect(await readExpenseTotal(asked)).toBe(5000);
  expect(await readExpenseTotal({ ...asked, category: "rent" })).toBe(5000);
  expect(await readExpenseTotal({ ...asked, category: "water" })).toBe(0);
});

test("resposta em outro formato é erro, e não zero", async () => {
  fake.rpc.mockResolvedValue({ data: {}, error: null });
  await expect(readExpenseTotal(asked)).rejects.toThrow();
});

test("a falha leva só o código, sem a mensagem do banco", async () => {
  const error = { code: "42501", message: "segredo" };
  fake.rpc.mockResolvedValue({ data: null, error });
  fake.one.mockResolvedValue({ data: null, error });
  fake.range.mockResolvedValue({ data: null, count: null, error: { message: "segredo" } });

  const text = "Não deu para ler as despesas";
  await expect(readExpenseTotal(asked)).rejects.toThrow(`${text} (42501).`);
  await expect(readExpense("e1")).rejects.toThrow(`${text} (42501).`);
  await expect(readExpenses({ ...asked, page: 1 })).rejects.toThrow(`${text} (sem código).`);
});
