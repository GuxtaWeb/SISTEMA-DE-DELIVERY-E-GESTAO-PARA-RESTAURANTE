import { afterEach, describe, expect, test, vi } from "vitest";
import { brand } from "@/config/brand";
import { getSource } from "./source";

const URL_NAME = "NEXT_PUBLIC_SUPABASE_URL";
const KEY_NAME = "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY";
const url = "https://exemplo.supabase.co";
const publishableKey = "sb_publishable_teste";

const stub = (address: string, key: string) => {
  vi.stubEnv(URL_NAME, address);
  vi.stubEnv(KEY_NAME, key);
};

afterEach(() => {
  vi.unstubAllEnvs();
  brand.isProvisional = true;
});

test("sem variáveis, a demonstração", () => {
  stub("", "");

  expect(getSource()).toBeNull();
});

test.each([
  [url, "", KEY_NAME],
  ["", publishableKey, URL_NAME],
])("só uma variável: diz qual falta", (address, key, missing) => {
  stub(address, key);

  expect(getSource).toThrow(missing);
});

test("as duas: o banco", () => {
  stub(url, publishableKey);

  expect(getSource()).toEqual({ url, publishableKey });
});

describe("marca definitiva, sem banco", () => {
  test("a loja publicada não mostra a demonstração", () => {
    stub("", "");
    vi.stubEnv("VERCEL_ENV", "production");
    brand.isProvisional = false;

    expect(getSource).toThrow(/demonstração/);
  });

  test.each(["preview", undefined])(
    "o endereço de teste e as checagens mostram (VERCEL_ENV: %s)",
    (target) => {
      stub("", "");
      vi.stubEnv("VERCEL_ENV", target);
      brand.isProvisional = false;

      expect(getSource()).toBeNull();
    },
  );
});
