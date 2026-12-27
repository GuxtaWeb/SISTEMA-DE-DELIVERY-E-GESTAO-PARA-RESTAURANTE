import { afterEach, describe, expect, test, vi } from "vitest";
import { generateMetadata } from "@/app/(store)/layout";
import robots from "@/app/robots";
import nextConfig from "@/next.config";
import { siteUrl } from "./site";

const brand = vi.hoisted(() => ({
  name: "Tacho",
  description: "",
  isProvisional: true,
}));

vi.mock("@/config/brand", () => ({ brand }));
vi.mock("@/services/restaurant", () => ({
  getBrand: async () => ({ name: "Açaí do João", description: "Açaí" }),
}));
// A fonte só existe no build do Next.
vi.mock("@/config/fonts", () => ({ fontVariables: "fontes" }));

afterEach(() => vi.unstubAllEnvs());

/** O que um buscador encontra: na página, no cabeçalho e no robots.txt. */
async function forSearchEngines(
  isProvisional: boolean,
  target: string | undefined,
) {
  brand.isProvisional = isProvisional;
  vi.stubEnv("VERCEL_ENV", target);

  const rules = await nextConfig.headers!();

  return {
    page: (await generateMetadata()).robots,
    header: rules
      .flatMap(({ headers }) => headers)
      .find(({ key }) => key === "X-Robots-Tag")?.value,
    sitemap: robots().sitemap,
  };
}

test("mudar isProvisional libera a loja publicada inteira, de uma vez", async () => {
  expect(await forSearchEngines(false, "production")).toEqual({
    page: undefined,
    header: undefined,
    sitemap: `${siteUrl.origin}/sitemap.xml`,
  });
});

test.each([
  ["marca provisória, publicada", true, "production"],
  ["marca provisória, endereço de teste", true, "preview"],
  ["marca definitiva, endereço de teste", false, "preview"],
  ["marca definitiva, fora da Vercel", false, undefined],
])("fora dos buscadores: %s", async (_, isProvisional, target) => {
  expect(await forSearchEngines(isProvisional, target)).toEqual({
    page: { index: false, follow: false },
    header: "noindex",
    sitemap: undefined,
  });
});

describe("endereço público", () => {
  test.each([
    ["https://exemplo.com.br", "projeto.vercel.app", "https://exemplo.com.br/"],
    ["", "projeto.vercel.app", "https://projeto.vercel.app/"],
    ["", "", "http://localhost:3100/"],
  ])("site %s, Vercel %s: %s", async (site, vercel, expected) => {
    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", site);
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", vercel);

    expect((await import("./site")).siteUrl.href).toBe(expected);
  });
});
