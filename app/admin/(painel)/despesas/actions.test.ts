// O que o banco local não provoca: a virada do dia no fuso e a resposta perdida.
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { NO_ANSWER, SAVE_FAILED, SESSION_EXPIRED } from "@/lib/panel/save";
import { FUTURE_DATE } from "@/lib/validations/expense";
import { INVALID_INPUT } from "@/services/panel-save";
import type { ExpenseForm } from "@/types/finance";
import { createExpense, deleteExpense, updateExpense } from "./actions";

const fake = vi.hoisted(() => ({
  refresh: vi.fn(),
  getAdmin: vi.fn(),
  write: vi.fn(),
  answer: vi.fn(),
}));

vi.mock("next/cache", () => ({ refresh: fake.refresh }));
vi.mock("@/services/auth", () => ({ getAdmin: fake.getAdmin }));
vi.mock("@/services/restaurant", () => ({
  getRestaurant: async () => ({ operation: { timeZone: "America/Sao_Paulo" } }),
}));
vi.mock("@/lib/supabase/env", () => ({ getSupabaseEnv: () => ({}) }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => {
    const query = { eq: () => query, select: fake.answer };
    const write = (name: string) => (row?: object) => {
      fake.write(name, row);
      return query;
    };
    return {
      supabase: {
        from: () => ({
          upsert: write("upsert"),
          update: write("update"),
          delete: write("delete"),
        }),
      },
    };
  },
}));

const id = "0608ed06-e3ef-48c4-8e65-062905329f5c";
const form: ExpenseForm = {
  name: "Conta de luz",
  category: "energy",
  amountCents: 32050,
  spentOn: "2026-12-26",
  description: "",
};
const all = [
  ["criar", () => createExpense(id, form)],
  ["editar", () => updateExpense(id, form)],
  ["apagar", () => deleteExpense(id)],
] as const;

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  fake.getAdmin.mockResolvedValue({ id: "u1", email: "" });
  fake.answer.mockResolvedValue({ data: [{ id }], error: null });
  // Em São Paulo ainda é dia 26, 23h30; no servidor já é dia 27.
  vi.useFakeTimers({ now: new Date("2026-12-27T02:30:00Z") });
});
afterEach(() => vi.useRealTimers());

describe.each(all)("%s", (_, run) => {
  test("salvou: atualiza a tela", async () => {
    expect(await run()).toEqual({ ok: true, data: null });
    expect(fake.refresh).toHaveBeenCalledOnce();
  });

  test("zero linhas não é salvo", async () => {
    fake.answer.mockResolvedValue({ data: [], error: null });
    expect(await run()).toMatchObject({
      ok: false,
      error: expect.stringContaining("não existe mais"),
    });
    expect(fake.refresh).not.toHaveBeenCalled();
  });

  test.each([
    ["resposta perdida", "", NO_ANSWER],
    ["sem permissão", "42501", SESSION_EXPIRED],
    ["outra recusa", "23514", SAVE_FAILED],
  ])("%s", async (_, code, error) => {
    fake.answer.mockResolvedValue({ data: null, error: { code } });
    expect(await run()).toEqual({ ok: false, error });
    expect(fake.refresh).not.toHaveBeenCalled();
  });

  test("sem administrador, nada chega ao banco", async () => {
    fake.getAdmin.mockResolvedValue(null);
    expect(await run()).toEqual({ ok: false, error: SESSION_EXPIRED });
    expect(fake.write).not.toHaveBeenCalled();
  });
});

describe.each([
  ["criar", createExpense],
  ["editar", updateExpense],
])("a data ao %s", (_, run) => {
  test("amanhã, no fuso do restaurante, é recusada", async () => {
    expect(await run(id, { ...form, spentOn: "2026-12-27" })).toEqual({
      ok: false,
      error: FUTURE_DATE,
      field: "spentOn",
    });
    expect(fake.write).not.toHaveBeenCalled();
  });

  test("id que não é uuid é recusado", async () => {
    expect(await run("1", form)).toEqual({ ok: false, error: INVALID_INPUT });
    expect(fake.write).not.toHaveBeenCalled();
  });
});

test("criar grava por id, com o que foi conferido", async () => {
  await createExpense(id, { ...form, name: " Conta de luz " });
  expect(fake.write).toHaveBeenCalledWith("upsert", {
    id,
    name: "Conta de luz",
    category: "energy",
    amount_cents: 32050,
    spent_on: "2026-12-26",
    description: null,
  });
});
