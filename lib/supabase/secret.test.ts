import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { createSecretClient, getSecretKey } from "./secret";

const createClient = vi.hoisted(() => vi.fn());
vi.mock("@supabase/supabase-js", () => ({ createClient }));

const NAME = "SUPABASE_SECRET_KEY";
const key = "sb_secret_exemplo-1_A";

beforeEach(() => createClient.mockReset());
afterEach(() => vi.unstubAllEnvs());

test("a chave sai sem os espaços em volta", () => {
  vi.stubEnv(NAME, ` ${key}\n`);
  expect(getSecretKey()).toBe(key);
});

test.each([
  undefined,
  "  ",
  "sb_publishable_exemplo",
  "sb_secret_",
  "sb_secret_exemplo com espaço",
  "eyJexemplo.eyJexemplo.exemplo",
])("recusa %s citando a variável e nunca o valor", (wrong) => {
  vi.stubEnv(NAME, wrong);

  expect(getSecretKey).toThrow(NAME);
  expect(getSecretKey).not.toThrow(/exemplo/);
});

test("o cliente secreto não guarda nem renova sessão", () => {
  vi.stubEnv(NAME, key);
  createSecretClient("https://exemplo.supabase.co");

  expect(createClient).toHaveBeenCalledWith(
    "https://exemplo.supabase.co",
    key,
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    },
  );
});
