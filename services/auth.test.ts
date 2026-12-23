import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { getAdmin, isLoginOpen, requireAdmin, signIn, signOut } from "./auth";

const fake = vi.hoisted(() => ({
  saved: vi.fn(),
  canProceed: vi.fn(),
  signInWithPassword: vi.fn(),
  signOut: vi.fn(),
  getClaims: vi.fn(),
  getSession: vi.fn(),
  profile: vi.fn(),
  sleep: vi.fn(),
}));

type Options = {
  cookies: { setAll: (list: object[]) => void };
};

vi.mock("@supabase/ssr", () => ({
  createServerClient: (_url: string, _key: string, { cookies }: Options) => {
    // Como a biblioteca: entrar e sair gravam cookies na mesma chamada.
    const write = (value: string) =>
      cookies.setAll([{ name: "sb-token", value, options: {} }]);
    return {
      auth: {
        signInWithPassword: async (credentials: object) => {
          const result = await fake.signInWithPassword(credentials);
          if (!result.error) write("aberta");
          return result;
        },
        signOut: async (options: object) => {
          write("");
          return fake.signOut(options);
        },
        getClaims: fake.getClaims,
        getSession: fake.getSession,
      },
      from: (table: string) => ({
        select: (columns: string) => ({
          eq: (column: string, id: string) => ({
            maybeSingle: () => fake.profile(table, columns, column, id),
          }),
        }),
      }),
    };
  },
}));
vi.mock("next/headers", () => ({
  cookies: async () => ({ getAll: () => [], set: fake.saved }),
}));
vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`redirect ${path}`);
  },
}));
vi.mock("node:timers/promises", () => ({ setTimeout: fake.sleep }));
vi.mock("./rate-limit", () => ({ canProceed: fake.canProceed }));

const credentials = { email: "nome@exemplo.com", password: "senha-de-teste" };
const admin = { data: { role: "admin" }, error: null };
const nobody = { data: null, error: null };
const authError = (status: number | undefined, code?: string) => ({
  data: { user: null, session: null },
  error: { status, code, message: "nome@exemplo.com senha-de-teste" },
});

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://exemplo.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_exemplo");
  vi.stubEnv("SUPABASE_SECRET_KEY", "sb_secret_exemplo");
  vi.spyOn(console, "error").mockImplementation(() => {});
  for (const mock of Object.values(fake)) mock.mockReset();
  fake.canProceed.mockResolvedValue(true);
  fake.signInWithPassword.mockResolvedValue({
    data: { user: { id: "u1" }, session: {} },
    error: null,
  });
  fake.signOut.mockResolvedValue({ error: null });
  fake.getClaims.mockResolvedValue({
    data: { claims: { sub: "u1", email: "nome@exemplo.com" } },
    error: null,
  });
  fake.profile.mockResolvedValue(admin);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const log = () => JSON.stringify(vi.mocked(console.error).mock.calls);

describe("configuração", () => {
  test("completa abre a entrada", () => {
    expect(isLoginOpen()).toBe(true);
    expect(console.error).not.toHaveBeenCalled();
  });

  test.each(["", "sb_publishable_exemplo"])(
    "sem chave secreta fecha e cita o nome, não o valor",
    async (wrong) => {
      vi.stubEnv("SUPABASE_SECRET_KEY", wrong);

      expect(isLoginOpen()).toBe(false);
      expect(await signIn(credentials)).toBe("closed");
      expect(fake.signInWithPassword).not.toHaveBeenCalled();
      expect(log()).toContain("SUPABASE_SECRET_KEY");
      expect(log()).not.toContain("exemplo");
    },
  );

  test("sem nada, o registro cita as três variáveis", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "");
    vi.stubEnv("SUPABASE_SECRET_KEY", "");

    expect(isLoginOpen()).toBe(false);
    expect(log()).toContain("NEXT_PUBLIC_SUPABASE_URL");
    expect(log()).toContain("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
    expect(log()).toContain("SUPABASE_SECRET_KEY");
  });
});

describe("entrar", () => {
  test("conta a tentativa antes de conferir a senha", async () => {
    await signIn(credentials);

    expect(fake.canProceed).toHaveBeenCalledWith("login", {
      maxHits: 10,
      windowSeconds: 900,
    });
    expect(fake.canProceed.mock.invocationCallOrder[0]).toBeLessThan(
      fake.signInWithPassword.mock.invocationCallOrder[0],
    );
  });

  test.each([
    ["passou do limite", false, "blocked"],
    ["sem conseguir contar", null, "unavailable"],
  ])("%s: não chama o login", async (_name, allowed, result) => {
    fake.canProceed.mockResolvedValue(allowed);

    expect(await signIn(credentials)).toBe(result);
    expect(fake.signInWithPassword).not.toHaveBeenCalled();
  });

  test("admin entra e a sessão é gravada", async () => {
    expect(await signIn(credentials)).toBe("ok");
    expect(fake.profile).toHaveBeenCalledWith("profiles", "role", "id", "u1");
    expect(fake.saved).toHaveBeenCalledExactlyOnceWith("sb-token", "aberta", {});
    expect(fake.signOut).not.toHaveBeenCalled();
  });

  test.each([nobody, { data: { role: "none" }, error: null }])(
    "conta comum recebe a resposta de senha errada, sem sessão",
    async (profile) => {
      fake.profile.mockResolvedValue(profile);

      expect(await signIn(credentials)).toBe("mismatch");
      expect(fake.signOut).toHaveBeenCalledWith({ scope: "local" });
      expect(fake.saved).not.toHaveBeenCalled();
    },
  );

  test.each([
    [400, "invalid_credentials"],
    [400, "email_not_confirmed"],
    [403, "user_banned"],
  ])("erro %s %s não revela a conta", async (status, code) => {
    fake.signInWithPassword.mockResolvedValue(authError(status, code));

    expect(await signIn(credentials)).toBe("mismatch");
    expect(fake.saved).not.toHaveBeenCalled();
  });

  test.each([0, undefined, 500, 503])("status %s é falha nossa", async (status) => {
    fake.signInWithPassword.mockResolvedValue(authError(status));

    expect(await signIn(credentials)).toBe("unavailable");
    expect(log()).not.toMatch(/exemplo\.com|senha-de-teste/);
  });

  test("a resposta nunca sai antes do piso de tempo", async () => {
    let release = () => {};
    fake.sleep.mockReturnValue(new Promise<void>((done) => (release = done)));
    const settled = vi.fn();
    const answer = signIn(credentials).then(settled);

    await vi.waitFor(() => expect(fake.saved).toHaveBeenCalled());
    expect(settled).not.toHaveBeenCalled();
    release();
    await answer;
    expect(settled).toHaveBeenCalledWith("ok");
  });

  test("429 do Supabase é bloqueio", async () => {
    fake.signInWithPassword.mockResolvedValue(authError(429));

    expect(await signIn(credentials)).toBe("blocked");
  });

  test("exceção no login é falha nossa", async () => {
    fake.signInWithPassword.mockRejectedValue(new Error("senha-de-teste"));

    expect(await signIn(credentials)).toBe("unavailable");
    expect(log()).not.toContain("senha-de-teste");
  });

  test.each([
    ["erro", () => fake.profile.mockResolvedValue({ data: null, error: { code: "PGRST" } })],
    ["exceção", () => fake.profile.mockRejectedValue(new Error("rede"))],
  ])("%s ao ler o papel não entra e encerra a sessão", async (_name, fail) => {
    fail();

    expect(await signIn(credentials)).toBe("unavailable");
    expect(fake.signOut).toHaveBeenCalledWith({ scope: "local" });
    expect(fake.saved).not.toHaveBeenCalled();
  });
});

describe("quem está no painel", () => {
  test("admin é devolvido com id e e-mail", async () => {
    const who = { id: "u1", email: "nome@exemplo.com" };

    expect(await getAdmin()).toStrictEqual(who);
    expect(await requireAdmin()).toStrictEqual(who);
    expect(fake.getSession).not.toHaveBeenCalled();
  });

  test.each([
    ["sem claims", () => fake.getClaims.mockResolvedValue({ data: null, error: null })],
    ["sem papel", () => fake.profile.mockResolvedValue(nobody)],
    ["sessão recusada", () => fake.getClaims.mockResolvedValue({ data: null, error: { name: "AuthApiError", status: 400 } })],
    ["banco recusa o token", () => fake.profile.mockResolvedValue({ data: null, error: { code: "PGRST303" }, status: 401 })],
    ["sem variáveis", () => vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "")],
  ])("%s: ninguém, e volta para a entrada", async (_name, arrange) => {
    arrange();

    expect(await getAdmin()).toBeNull();
    await expect(requireAdmin()).rejects.toThrow("redirect /admin/login");
    expect(fake.getSession).not.toHaveBeenCalled();
  });

  const authFailure = (error: object) => () =>
    fake.getClaims.mockResolvedValue({ data: null, error });

  test.each([
    ["erro do banco", () => fake.profile.mockResolvedValue({ data: null, error: { code: "PGRST" }, status: 503 })],
    ["exceção ao ler o papel", () => fake.profile.mockRejectedValue(new Error("nome@exemplo.com"))],
    ["exceção", () => fake.getClaims.mockRejectedValue(new Error("nome@exemplo.com"))],
    ["rede fora", authFailure({ __isAuthError: true, name: "AuthRetryableFetchError", status: 0 })],
    ["sem status", authFailure({ name: "AuthUnknownError" })],
    ["servidor com erro", authFailure({ name: "AuthApiError", status: 500 })],
  ])("%s: não deu para conferir, e ninguém vai para a entrada", async (_name, arrange) => {
    arrange();
    const failed = /^Não foi possível conferir quem está no painel\.$/;

    await expect(getAdmin()).rejects.toThrow(failed);
    await expect(requireAdmin()).rejects.toThrow(failed);
    expect(log()).not.toContain("nome@exemplo.com");
  });

  test("erro do banco fica no registro, só com código e status", async () => {
    fake.profile.mockResolvedValue({
      data: null,
      error: { code: "PGRST", message: "nome@exemplo.com" },
      status: 500,
    });
    await expect(getAdmin()).rejects.toThrow();

    expect(log()).toContain("PGRST");
    expect(log()).not.toContain("nome@exemplo.com");
  });
});

describe("sair", () => {
  test("encerra só este aparelho e apaga o cookie", async () => {
    await signOut();

    expect(fake.signOut).toHaveBeenCalledWith({ scope: "local" });
    expect(fake.saved).toHaveBeenCalledWith("sb-token", "", {});
  });

  test("sessão que o Supabase não encerrou fica no registro", async () => {
    fake.signOut.mockResolvedValue({ error: { code: "falhou", status: 500 } });
    await signOut();

    expect(log()).toContain("falhou");
  });

  test("sem configuração, não quebra", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "");

    await expect(signOut()).resolves.toBeUndefined();
    expect(fake.signOut).not.toHaveBeenCalled();
  });
});
