// Toda ação, rota e página do painel, chamada por quem não é administrador. A
// lista vem dos arquivos: rota, página e `*actions.ts` novos entram sozinhos.
import { afterAll, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { SESSION_EXPIRED } from "@/lib/panel/save";
import { createClient } from "@/lib/supabase/server";
import {
  createAccount,
  deleteAccounts,
  local,
  removeRole,
  sql,
} from "./local-supabase";

/** Os cookies do navegador da vez. */
const jar = vi.hoisted(() => new Map<string, string>());
const updateTag = vi.hoisted(() => vi.fn());
vi.mock("next/headers", () => ({
  cookies: async () => ({
    getAll: () => [...jar].map(([name, value]) => ({ name, value })),
    set: (name: string, value: string) =>
      value ? jar.set(name, value) : jar.delete(name),
  }),
}));
vi.mock("next/server", async (original) => ({
  ...(await original<object>()),
  connection: async () => {},
}));
vi.mock("next/cache", () => ({
  updateTag,
  cacheLife: () => {},
  cacheTag: () => {},
}));

type Call = (...args: unknown[]) => unknown;
type Cookies = [string, string][];

/** Só estas podem ser chamadas por qualquer um: sair não lê nem grava cadastro. */
const OPEN = ["logout"];

const actionFiles = import.meta.glob<Record<string, Call>>(
  [
    "/app/admin/[(]painel[)]/**/*actions.ts",
    "/services/realtime-token.ts",
  ],
);
const routeFiles = import.meta.glob<Record<string, Call>>(
  "/app/admin/[(]painel[)]/**/route.ts",
);
const pageFiles = import.meta.glob<{ default: Call }>(
  "/app/admin/[(]painel[)]/**/page.tsx",
);

const nowhere = "00000000-0000-4000-8000-000000000000";
const calls: [name: string, call: () => unknown][] = [];

/**
 * O banco inteiro do restaurante, tabela a tabela, para ver que nada mudou. Vê
 * também o que outro programa gravar enquanto o teste roda: a falha diz onde.
 */
const snapshot = (): Record<string, string> =>
  JSON.parse(
    sql(`select json_object_agg(tablename, md5(query_to_xml(format('select * from public.%I t order by t::text', tablename), true, false, '')::text))
      from pg_tables where schemaname = 'public' and tablename not in ('profiles', 'rate_limits');`),
  );

async function cookiesOf(client: Awaited<ReturnType<typeof createAccount>>) {
  const { data } = await client.auth.getSession();
  jar.clear();
  const env = { url: local.url, publishableKey: local.publishableKey };
  const { supabase } = await createClient(env);
  const { error } = await supabase.auth.setSession(data.session!);
  if (error) throw error;
  // A gravação dos cookies vem de um evento, depois da resposta.
  await vi.waitFor(() => expect(jar.size).toBeGreaterThan(0));
  return [...jar] as Cookies;
}

function browseAs(cookies: Cookies) {
  jar.clear();
  for (const [name, value] of cookies) jar.set(name, value);
}

/** O que a chamada fez: "recusada" ou o que ela devolveu no lugar. */
async function attempt(call: () => unknown) {
  try {
    const result = await call();
    if (result instanceof Response) {
      return result.status === 401 ? "recusada" : `HTTP ${result.status}`;
    }
    const { ok, error } = (result ?? {}) as { ok?: boolean; error?: string };
    return ok === false && error === SESSION_EXPIRED ? "recusada" : "passou";
  } catch (error) {
    const { digest = "" } = error as { digest?: string };
    if (/^NEXT_REDIRECT;\w+;\/admin\/login;/.test(digest)) return "recusada";
    return `falhou: ${digest || error}`;
  }
}

beforeAll(async () => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", local.url);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", local.publishableKey);

  for (const [file, load] of Object.entries(actionFiles)) {
    for (const [name, action] of Object.entries(await load())) {
      if (typeof action === "function" && !OPEN.includes(name)) {
        // Sem argumentos: a conferência de quem chama vem antes de tudo.
        calls.push([`${file} ${name}`, () => action()]);
      }
    }
  }
  for (const [file, load] of Object.entries(routeFiles)) {
    for (const [method, handler] of Object.entries(await load())) {
      if (typeof handler !== "function") continue;
      const body = method === "GET" ? undefined : "{}";
      calls.push([
        `${file} ${method}`,
        () => handler(new Request("http://localhost/", { method, body })),
      ]);
    }
  }
  for (const [file, load] of Object.entries(pageFiles)) {
    const { default: Page } = await load();
    calls.push([
      file,
      () =>
        Page({
          params: Promise.resolve({ id: nowhere, rest: ["x"] }),
          searchParams: Promise.resolve({}),
        }),
    ]);
  }
}, 120_000);

beforeEach(() => updateTag.mockClear());

afterAll(async () => {
  await deleteAccounts();
  vi.unstubAllEnvs();
});

const run = async () => {
  const results: Record<string, string> = {};
  for (const [name, call] of calls) results[name] = await attempt(call);
  return results;
};

test("a lista tem as ações, as rotas e as páginas", () => {
  expect(Object.keys(actionFiles).length).toBeGreaterThanOrEqual(12);
  expect(Object.keys(routeFiles).length).toBeGreaterThanOrEqual(2);
  expect(Object.keys(pageFiles).length).toBeGreaterThanOrEqual(20);
});

describe("quem não é administrador", () => {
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
  ])("%s é recusado em tudo, e nada muda", async (_, signIn) => {
    const cookies = await signIn();
    const was = snapshot();
    browseAs(cookies);

    expect(await run()).toEqual(
      Object.fromEntries(calls.map(([name]) => [name, "recusada"])),
    );

    expect(snapshot()).toEqual(was);
    expect(updateTag).not.toHaveBeenCalled();
  }, 120_000);
});

test("controle: as mesmas chamadas do administrador não são recusadas", async () => {
  browseAs(await cookiesOf(await createAccount("admin")));
  const was = snapshot();

  const refused = Object.entries(await run()).filter(
    ([, result]) => result === "recusada",
  );

  expect(refused).toEqual([]);
  expect(snapshot()).toEqual(was);
}, 120_000);
