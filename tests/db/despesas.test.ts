// A tela de despesas contra o banco local: as ações e a leitura como o navegador as
// chama. Usa 2004, que a loja não alcança, e apaga no fim só o que criou.
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import {
  createExpense,
  deleteExpense,
  updateExpense,
} from "@/app/admin/(painel)/despesas/actions";
import { SESSION_EXPIRED } from "@/lib/panel/save";
import { createClient } from "@/lib/supabase/server";
import { FUTURE_DATE } from "@/lib/validations/expense";
import {
  readExpense,
  readExpenses,
  readExpenseTotal,
} from "@/services/panel-expenses";
import type { ExpenseForm } from "@/types/finance";
import {
  createAccount,
  deleteAccounts,
  local,
  removeRole,
  sql,
} from "./local-supabase";

/** Os cookies do navegador da vez. */
const jar = vi.hoisted(() => new Map<string, string>());
const fake = vi.hoisted(() => ({ refresh: vi.fn(), getAdmin: vi.fn() }));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    getAll: () => [...jar].map(([name, value]) => ({ name, value })),
    set: (name: string, value: string) =>
      value ? jar.set(name, value) : jar.delete(name),
  }),
}));
vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("next/cache", () => ({
  refresh: fake.refresh,
  cacheLife: () => {},
  cacheTag: () => {},
}));
// A conferência de verdade, a não ser quando a prova é a do banco.
vi.mock("@/services/auth", async (original) => {
  const auth = await original<typeof import("@/services/auth")>();
  fake.getAdmin.mockImplementation(auth.getAdmin);
  return { ...auth, getAdmin: fake.getAdmin };
});

type Account = Awaited<ReturnType<typeof createAccount>>;
type Cookies = [string, string][];

async function cookiesOf(client: Account): Promise<Cookies> {
  const { data } = await client.auth.getSession();
  jar.clear();
  const env = { url: local.url, publishableKey: local.publishableKey };
  const { supabase } = await createClient(env);
  const { error } = await supabase.auth.setSession(data.session!);
  if (error) throw error;
  // A gravação dos cookies vem de um evento, depois da resposta.
  await vi.waitFor(() => expect(jar.size).toBeGreaterThan(0));
  return [...jar];
}

function browseAs(cookies: Cookies) {
  jar.clear();
  for (const [name, value] of cookies) jar.set(name, value);
}

/** O nome de tudo o que o teste cria: é por ele que se limpa. */
const mark = `prova-${randomUUID()}`;
const form = (changes: Partial<ExpenseForm> = {}): ExpenseForm => ({
  name: mark,
  category: "rent",
  amountCents: 1000,
  spentOn: "2004-01-10",
  description: "",
  ...changes,
});

const saved = { ok: true, data: null };
const january = { from: "2004-01-01", to: "2004-01-31", category: null };
let admin: Cookies;

/** As do teste, vistas por fora da API. */
const mine = () =>
  sql(`select coalesce(json_agg(e order by id), '[]') from public.expenses e where name = '${mark}';`);
const clear = () => sql(`delete from public.expenses where name = '${mark}';`);

beforeAll(async () => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", local.url);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", local.publishableKey);
  admin = await cookiesOf(await createAccount("admin"));
});

beforeEach(() => {
  browseAs(admin);
  fake.refresh.mockClear();
});

afterAll(async () => {
  try {
    clear();
  } finally {
    await deleteAccounts();
    vi.unstubAllEnvs();
  }
});

test("cria, edita e apaga", async () => {
  const id = randomUUID();
  expect(await createExpense(id, form({ description: "Loja" }))).toEqual(saved);
  expect(await readExpense(id)).toEqual({
    id,
    name: mark,
    category: "rent",
    amountCents: 1000,
    spentOn: "2004-01-10",
    description: "Loja",
  });

  const edited = form({ category: "water", amountCents: 2500, spentOn: "2004-01-11" });
  expect(await updateExpense(id, edited)).toEqual(saved);
  expect(await readExpense(id)).toEqual({ id, ...edited, description: null });

  expect(await deleteExpense(id)).toEqual(saved);
  expect(await readExpense(id)).toBeNull();
  expect(fake.refresh).toHaveBeenCalledTimes(3);

  // Apagada em outra aba: nenhuma das duas diz que salvou.
  for (const result of [await updateExpense(id, edited), await deleteExpense(id)]) {
    expect(result).toMatchObject({ ok: false });
  }
  expect(await readExpense(id)).toBeNull();
  expect(fake.refresh).toHaveBeenCalledTimes(3);
});

test("enviar duas vezes não cria duas: fica o último envio", async () => {
  const id = randomUUID();
  const both = await Promise.all([
    createExpense(id, form()),
    createExpense(id, form()),
  ]);
  expect(both).toEqual([saved, saved]);
  expect(await createExpense(id, form({ amountCents: 1500 }))).toEqual(saved);

  expect(JSON.parse(mine())).toMatchObject([{ id, amount_cents: 1500 }]);
  clear();
});

test("data futura não chega ao banco", async () => {
  const id = randomUUID();
  const late = form({ spentOn: "2099-01-01" });
  const refused = { ok: false, error: FUTURE_DATE, field: "spentOn" };
  expect(await createExpense(id, late)).toEqual(refused);
  expect(await createExpense(id, form())).toEqual(saved);
  expect(await updateExpense(id, late)).toEqual(refused);
  expect(JSON.parse(mine())).toMatchObject([{ id, spent_on: "2004-01-10" }]);
  clear();
});

describe("quem não é administrador não muda nem lê nada", () => {
  const id = randomUUID();
  beforeAll(async () => {
    browseAs(admin);
    expect(await createExpense(id, form())).toEqual(saved);
  });
  afterAll(() => {
    clear();
  });

  test.each([
    ["visitante", async (): Promise<Cookies> => []],
    ["conta comum", async () => cookiesOf(await createAccount())],
    [
      "ex-administrador",
      async () => {
        const client = await createAccount("admin");
        const cookies = await cookiesOf(client);
        await removeRole(client);
        return cookies;
      },
    ],
  ])("%s", async (_, signIn) => {
    const cookies = await signIn();
    const was = mine();
    const calls = [
      () => createExpense(randomUUID(), form()),
      () => createExpense(id, form({ amountCents: 1 })),
      () => updateExpense(id, form({ amountCents: 1 })),
      () => deleteExpense(id),
    ];

    for (const call of calls) {
      browseAs(cookies);
      expect(await call()).toEqual({ ok: false, error: SESSION_EXPIRED });
    }
    // Mesmo que a conferência da ação falhasse, o banco não deixa.
    for (const call of calls) {
      browseAs(cookies);
      fake.getAdmin.mockResolvedValueOnce({ id: "x", email: "" });
      expect(await call()).toMatchObject({ ok: false });
    }
    expect(mine()).toBe(was);
    expect(fake.refresh).not.toHaveBeenCalled();

    browseAs(cookies);
    // Sem permissão, ou vem vazio ou vem erro; nunca a despesa.
    expect(await readExpense(id).catch(() => null)).toBeNull();
    const list = await readExpenses({ ...january, page: 1 }).catch(() => null);
    expect(list?.expenses ?? []).toEqual([]);
    expect(await readExpenseTotal(january).catch(() => null)).toBeNull();
  });
});

describe("a lista e o total", () => {
  // 1.120 em fevereiro, 40 por dia: mais do que o PostgREST devolve de uma vez.
  const february = { from: "2004-02-01", to: "2004-02-28", category: null };
  const energy = { ...february, category: "energy" as const };

  beforeAll(() => {
    sql(`insert into public.expenses (id, name, category, amount_cents, spent_on)
      select gen_random_uuid(), '${mark}',
        (case when n % 16 = 0 then 'energy' else 'staff' end)::public.expense_category,
        n, date '2004-02-01' + n % 28
      from generate_series(1, 1120) n;`);
  });
  afterAll(() => {
    clear();
  });

  test("o total é o do filtro inteiro, e não o da página", async () => {
    expect(await readExpenseTotal(february)).toBe((1120 * 1121) / 2);
    // 16 + 32 + ... + 1120.
    expect(await readExpenseTotal(energy)).toBe((16 * 70 * 71) / 2);
    expect(await readExpenseTotal({ ...february, category: "water" })).toBe(0);
  });

  test("de 50 em 50, da mais recente para a mais antiga, sem repetir", async () => {
    const seen = [];
    for (let page = 1; page <= 23; page++) {
      const found = await readExpenses({ ...february, page });
      expect(found).toMatchObject({ count: 1120, page });
      expect(found.expenses).toHaveLength(page < 23 ? 50 : 20);
      seen.push(...found.expenses);
    }
    expect(new Set(seen.map(({ id }) => id)).size).toBe(1120);
    const days = seen.map(({ spentOn }) => spentOn);
    expect(days).toEqual([...days].sort().reverse());
    expect([days[0], days.at(-1)]).toEqual(["2004-02-28", "2004-02-01"]);
  });

  test("filtra por categoria e por dia, com as duas pontas", async () => {
    const found = await readExpenses({ ...energy, page: 2 });
    expect(found.count).toBe(70);
    expect(found.expenses).toHaveLength(20);
    expect(found.expenses.every(({ category }) => category === "energy")).toBe(true);

    const oneDay = { from: "2004-02-10", to: "2004-02-10", category: null };
    expect((await readExpenses({ ...oneDay, page: 1 })).count).toBe(40);
  });

  test("apagada a única da página 2, mostra a 1", async () => {
    // Exatamente 50: o começo da página 2 é o próprio total.
    sql(`insert into public.expenses (id, name, category, amount_cents, spent_on)
      select gen_random_uuid(), '${mark}', 'water', 100, date '2004-04-10'
      from generate_series(1, 50);`);
    const april = { from: "2004-04-01", to: "2004-04-30", category: null };
    const found = await readExpenses({ ...april, page: 2 });
    expect(found).toMatchObject({ count: 50, page: 1 });
    expect(found.expenses).toHaveLength(50);
  });

  test("página que não existe mais mostra a última", async () => {
    const found = await readExpenses({ ...energy, page: 9 });
    expect(found).toMatchObject({ count: 70, page: 2 });
    expect(found.expenses).toHaveLength(20);

    const empty = { from: "2004-03-01", to: "2004-03-31", category: null };
    expect(await readExpenses({ ...empty, page: 4 })).toEqual({
      expenses: [],
      count: 0,
      page: 1,
    });
  });
});
