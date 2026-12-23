import { afterEach, expect, test, vi } from "vitest";

/** A configuração é montada na importação. */
async function imagesFor(url: string, key: string) {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", url);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", key);
  vi.resetModules();
  return (await import("./next.config")).default.images;
}

afterEach(() => {
  vi.unstubAllEnvs();
});

test("sem banco, nada muda nas imagens", async () => {
  expect(await imagesFor("", "")).toBeUndefined();
});

test.each([
  ["https://exemplo.supabase.co", false],
  ["http://127.0.0.1:54321", true],
])("com banco em %s, só as fotos dele", async (url, isLocal) => {
  const images = await imagesFor(url, "sb_publishable_teste");

  expect(images).toEqual({
    remotePatterns: [new URL(`${url}/storage/v1/object/public/cardapio/**`)],
    maximumRedirects: 0,
    dangerouslyAllowLocalIP: isLocal,
  });
});
