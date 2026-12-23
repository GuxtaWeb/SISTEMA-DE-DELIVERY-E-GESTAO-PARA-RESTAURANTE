import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { canProceed } from "./rate-limit";

const fake = vi.hoisted(() => ({ rpc: vi.fn(), forwarded: "" as string | null }));

vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({ rpc: fake.rpc }),
}));
vi.mock("next/headers", () => ({
  headers: async () =>
    new Headers(
      fake.forwarded === null ? {} : { "x-forwarded-for": fake.forwarded },
    ),
}));

const limit = { maxHits: 10, windowSeconds: 900 };

beforeEach(() => {
  fake.forwarded = "203.0.113.7";
  fake.rpc.mockReset().mockResolvedValue({ data: true, error: null });
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://exemplo.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_exemplo");
  vi.stubEnv("SUPABASE_SECRET_KEY", "sb_secret_exemplo");
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const keyFor = async (forwarded: string | null, prefix = "login") => {
  fake.forwarded = forwarded;
  await canProceed(prefix, limit);
  return fake.rpc.mock.lastCall?.[1].rate_key as string;
};

test("conta no banco com a janela pedida e deixa seguir", async () => {
  expect(await canProceed("login", limit)).toBe(true);
  expect(fake.rpc).toHaveBeenCalledWith("hit_rate_limit", {
    rate_key: expect.stringMatching(/^[0-9a-f]{64}$/),
    max_hits: 10,
    window_seconds: 900,
  });
});

test("a chave muda com o IP e com o uso, sem levar o IP", async () => {
  const key = await keyFor("203.0.113.7");

  expect(await keyFor("203.0.113.7")).toBe(key);
  expect(await keyFor("203.0.113.8")).not.toBe(key);
  expect(await keyFor("203.0.113.7", "pedido")).not.toBe(key);
  expect(key).not.toContain("203");
});

test("vale o último IP da lista, aparado", async () => {
  const key = await keyFor("203.0.113.7");

  expect(await keyFor("198.51.100.1, 203.0.113.7 ")).toBe(key);
});

test("sem o cabeçalho, todos caem na mesma chave", async () => {
  const key = await keyFor(null);

  expect(key).toMatch(/^[0-9a-f]{64}$/);
  expect(await keyFor("")).toBe(key);
});

test.each([
  ["recusa", { data: false, error: null }, false],
  ["vazio", { data: null, error: null }, null],
  ["erro", { data: true, error: { code: "42501", message: "segredo" } }, null],
])("%s do banco não deixa seguir", async (_name, result, expected) => {
  fake.rpc.mockResolvedValue(result);

  expect(await canProceed("login", limit)).toBe(expected);
});

test("exceção não deixa seguir, e o registro leva só o código", async () => {
  fake.rpc.mockRejectedValue(
    Object.assign(new Error("203.0.113.7 sb_secret_exemplo"), { code: "X1" }),
  );

  expect(await canProceed("login", limit)).toBeNull();
  const log = JSON.stringify(vi.mocked(console.error).mock.calls);
  expect(log).toContain("X1");
  expect(log).not.toMatch(/203\.0|sb_secret_exemplo/);
});
