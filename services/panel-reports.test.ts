// O que o banco local não provoca: a falha e o servidor que devolve menos.
import { beforeEach, expect, test, vi } from "vitest";
import { readAllExpenses, readAllSales, readSoldOrders } from "./panel-reports";

const fake = vi.hoisted(() => ({
  answers: [] as object[],
  or: vi.fn(),
}));

vi.mock("@/lib/supabase/env", () => ({ getSupabaseEnv: () => ({ url: "" }) }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    supabase: {
      from: () => {
        const query = {
          then: (done: (answer: object) => unknown) => done(fake.answers.shift()!),
          or: (filter: string) => {
            fake.or(filter);
            return query;
          },
        } as Record<string, unknown>;
        for (const name of ["select", "eq", "gte", "lt", "lte", "order", "limit", "range"]) {
          query[name] = () => query;
        }
        return query;
      },
    },
  }),
}));

const period = { from: "2026-12-01", to: "2026-12-26" };
const sales = { ...period, timeZone: "America/Sao_Paulo" };
const AT = "2026-12-02T03:00:00.123456+00:00";
const sale = (id: string) => ({ id, number: 1, completed_at: AT });
const ok = (data: object[]) => ({ data, error: null });
const refused = { data: null, error: { code: "57014", message: "segredo" } };

async function readIds(batches: AsyncGenerator<{ id: string }[]>) {
  const ids: string[][] = [];
  for await (const rows of batches) ids.push(rows.map(({ id }) => id));
  return ids;
}

beforeEach(() => {
  fake.or.mockReset();
  fake.answers = [];
});

test("lote menor que o teto não é o fim: continua da última linha", async () => {
  fake.answers = [ok([sale("a"), sale("b")]), ok([sale("c")]), ok([]), ok([{}])];
  expect(await readIds(readAllSales(sales))).toEqual([["a", "b"], ["c"]]);
  // Os microssegundos do banco chegam inteiros.
  expect(fake.or.mock.calls).toEqual([
    [`completed_at.gt."${AT}",and(completed_at.eq."${AT}",id.gt.b)`],
    [`completed_at.gt."${AT}",and(completed_at.eq."${AT}",id.gt.c)`],
  ]);
});

test("falha no meio, ou papel perdido, é erro, e não fim", async () => {
  fake.answers = [ok([sale("a")]), refused];
  await expect(readIds(readAllSales(sales))).rejects.toThrow(
    "Não deu para ler as vendas (57014).",
  );
  fake.answers = [ok([sale("a")]), ok([]), ok([])];
  await expect(readIds(readAllSales(sales))).rejects.toThrow("(42501)");
  fake.answers = [refused];
  await expect(readIds(readAllExpenses(period))).rejects.toThrow(
    "Não deu para ler as despesas (57014).",
  );
  fake.answers = [refused];
  await expect(readSoldOrders({ ...sales, page: 1 })).rejects.toThrow("(57014)");
});
