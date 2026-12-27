import { afterEach, describe, expect, test, vi } from "vitest";
import { getSupabaseEnv } from "./env";

const URL_NAME = "NEXT_PUBLIC_SUPABASE_URL";
const KEY_NAME = "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY";
const address = "https://exemplo.supabase.co";
const key = "sb_publishable_exemplo-1_A";

const read = (url: string | undefined, publishableKey: string | undefined) => {
  vi.stubEnv(URL_NAME, url);
  vi.stubEnv(KEY_NAME, publishableKey);
  return getSupabaseEnv();
};

const messageFor = (url: string, publishableKey: string) => {
  try {
    read(url, publishableKey);
  } catch (error) {
    return error instanceof Error ? error.message : "";
  }
  throw new Error("Deveria ter falhado.");
};

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("presença", () => {
  test.each([
    [undefined, undefined],
    ["", ""],
    ["  ", "\n"],
  ])("sem nenhuma é null", (url, publishableKey) => {
    expect(read(url, publishableKey)).toBeNull();
  });

  test.each([
    [URL_NAME, undefined, key],
    [URL_NAME, " ", key],
    [KEY_NAME, address, undefined],
    [KEY_NAME, address, " "],
  ])("diz que falta %s", (name, url, publishableKey) => {
    expect(() => read(url, publishableKey)).toThrow(`Falta preencher ${name}`);
  });

  test("as duas, sem os espaços em volta", () => {
    expect(read(` ${address} `, `${key}\n`)).toStrictEqual({
      url: address,
      publishableKey: key,
    });
  });
});

describe("endereço de teste da Vercel", () => {
  test.each([
    [address, key],
    [address, ""],
    ["", key],
  ])("recusa o banco, sem repetir o valor", (url, publishableKey) => {
    vi.stubEnv("VERCEL_ENV", "preview");
    const message = messageFor(url, publishableKey);

    expect(message).toContain("Production");
    expect(message).not.toContain("exemplo");
  });

  test("sem as variáveis, é a demonstração", () => {
    vi.stubEnv("VERCEL_ENV", "preview");

    expect(read("", "")).toBeNull();
  });

  test("a loja publicada usa o banco", () => {
    vi.stubEnv("VERCEL_ENV", "production");

    expect(read(address, key)?.url).toBe(address);
  });
});

describe("endereço", () => {
  test.each([
    [`${address}/`, address],
    [`${address}/rest/v1?a=1#b`, address],
    ["http://127.0.0.1:54321/", "http://127.0.0.1:54321"],
    ["http://localhost:54321", "http://localhost:54321"],
    ["http://[::1]:54321", "http://[::1]:54321"],
  ])("de %s fica só a origem", (url, origin) => {
    expect(read(url, key)?.url).toBe(origin);
  });

  test.each([
    "exemplo.supabase.co",
    "ftp://exemplo.supabase.co",
    "http://exemplo.supabase.co",
    "http://localhost.exemplo.com",
  ])("recusa %s sem repetir o valor", (url) => {
    const message = messageFor(url, key);

    expect(message).toContain(URL_NAME);
    expect(message).not.toContain("exemplo");
  });
});

describe("chave", () => {
  test.each([
    "sb_secret_exemplo",
    "eyJexemplo.eyJexemplo.exemplo",
    "sb_publishable_",
    "sb_publishable_exemplo com espaço",
    "exemplo_sb_publishable_1",
    "chave-exemplo",
  ])("recusa a que não é publicável sem repetir o valor", (wrong) => {
    const message = messageFor(address, wrong);

    expect(message).toContain(KEY_NAME);
    expect(message).toContain("sb_publishable_");
    expect(message).toContain("secreta");
    expect(message).toContain("navegador");
    expect(message).not.toContain("exemplo");
  });
});
