import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { config, proxy } from "./proxy";

const fake = vi.hoisted(() => ({
  createServerClient: vi.fn(),
  getSession: vi.fn(),
  claims: null as { sub: string } | null,
  writes: false,
}));

vi.mock("@supabase/ssr", () => ({
  createServerClient: fake.createServerClient,
}));

const cacheHeaders = {
  "Cache-Control": "private, no-cache, no-store, must-revalidate, max-age=0",
  Expires: "0",
  Pragma: "no-cache",
};

type Options = {
  cookieOptions: object;
  cookies: {
    getAll: () => { name: string; value: string }[];
    setAll: (list: object[], headers: Record<string, string>) => void;
  };
};

beforeEach(() => {
  fake.claims = null;
  fake.writes = false;
  fake.getSession.mockReset();
  fake.createServerClient.mockReset();
  fake.createServerClient.mockImplementation(
    (_url: string, _key: string, { cookies, cookieOptions }: Options) => ({
      auth: {
        getSession: fake.getSession,
        // Como a biblioteca: a renovação grava os cookies dentro do getClaims.
        getClaims: async () => {
          if (fake.writes) {
            cookies.setAll(
              [{ name: "sb-token", value: "novo", options: cookieOptions }],
              cacheHeaders,
            );
          }
          return { data: fake.claims && { claims: fake.claims }, error: null };
        },
      },
    }),
  );
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://exemplo.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_exemplo");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const visit = (path: string, method = "GET") =>
  proxy(new NextRequest(`https://loja.exemplo${path}`, { method }));

const expectSession = (response: Response) => {
  for (const [name, value] of Object.entries(cacheHeaders)) {
    expect(response.headers.get(name)).toBe(value);
  }
  const cookie = response.headers.get("set-cookie") ?? "";
  expect(cookie).toContain("sb-token=novo");
  expect(cookie).toContain("HttpOnly");
  expect(cookie).toMatch(/SameSite=lax/i);
};

const loginUrl = "https://loja.exemplo/admin/login";

test("só o painel passa pelo proxy", () => {
  expect(config.matcher).toEqual(["/admin/:path*"]);
});

test("a entrada passa sem falar com o Supabase", async () => {
  fake.writes = true;
  const response = await visit("/admin/login");

  expect(fake.createServerClient).not.toHaveBeenCalled();
  expect(response.headers.get("location")).toBeNull();
  expect(response.headers.get("set-cookie")).toBeNull();
});

describe("sem sessão", () => {
  test.each(["GET", "HEAD"])("%s volta para a entrada", async (method) => {
    const response = await visit("/admin/pedidos?a=1", method);

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(loginUrl);
    expect(fake.getSession).not.toHaveBeenCalled();
  });

  test("o redirecionamento leva os cookies e os cabeçalhos de cache", async () => {
    fake.writes = true;
    const response = await visit("/admin");

    expect(response.headers.get("location")).toBe(loginUrl);
    expectSession(response);
  });

  test("POST passa: a ação confere por si", async () => {
    const response = await visit("/admin", "POST");

    expect(response.headers.get("location")).toBeNull();
  });

  // Cookie mudado numa ação faz o Next redesenhar o painel, que desviaria para
  // a entrada por cima do que foi digitado.
  test("POST com a sessão recusada não grava cookie, e a ação já o vê sem ela", async () => {
    fake.writes = true;
    const response = await visit("/admin/configuracoes", "POST");

    expect(response.headers.get("set-cookie")).toBeNull();
    expect(response.headers.get("x-middleware-set-cookie")).toBeNull();
    expect(response.headers.get("x-middleware-request-cookie")).toContain(
      "sb-token=novo",
    );
  });

  test.each([
    ["", "", "NEXT_PUBLIC_SUPABASE_URL"],
    ["https://exemplo.supabase.co", "", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"],
  ])("sem as variáveis, volta para a entrada e diz o que falta", async (url, key, missing) => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", url);
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", key);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const response = await visit("/admin");

    expect(response.headers.get("location")).toBe(loginUrl);
    expect(fake.createServerClient).not.toHaveBeenCalled();
    expect(JSON.stringify(log.mock.calls)).toContain(missing);
  });

  test("sessão recusada também desvia", async () => {
    fake.createServerClient.mockImplementation(() => ({
      auth: {
        getClaims: async () => ({
          data: null,
          error: { name: "AuthApiError", status: 400 },
        }),
      },
    }));

    expect((await visit("/admin")).headers.get("location")).toBe(loginUrl);
  });
});

test.each([
  [
    "rede fora",
    async () => ({
      data: null,
      error: { __isAuthError: true, name: "AuthRetryableFetchError", status: 0 },
    }),
  ],
  [
    "exceção",
    async () => {
      throw new Error("rede");
    },
  ],
])("%s ao conferir não é ter saído: a página confere", async (_name, getClaims) => {
  fake.createServerClient.mockImplementation(() => ({ auth: { getClaims } }));
  vi.spyOn(console, "error").mockImplementation(() => {});

  expect((await visit("/admin")).headers.get("location")).toBeNull();
});

test("com sessão, segue com os cookies renovados e sem cache", async () => {
  fake.claims = { sub: "1" };
  fake.writes = true;
  const response = await visit("/admin");

  expect(response.headers.get("location")).toBeNull();
  expectSession(response);
  // O cookie novo também segue para quem desenha a página.
  expect(response.headers.get("x-middleware-request-cookie")).toContain(
    "sb-token=novo",
  );
});
