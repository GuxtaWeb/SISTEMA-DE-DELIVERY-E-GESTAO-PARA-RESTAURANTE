import { renderToString } from "react-dom/server";
import { beforeEach, expect, test, vi } from "vitest";

const brand = vi.hoisted(() => ({
  name: "Tacho",
  description: "",
  isProvisional: true,
}));

vi.mock("@/config/brand", () => ({ brand }));
vi.mock("@/services/restaurant", () => ({
  getBrand: async () => ({ name: "Açaí do João" }),
}));
// A fonte só existe no build do Next.
vi.mock("@/config/fonts", () => ({ fontVariables: "fontes" }));

beforeEach(() => vi.resetModules());

test.each([true, false])(
  "o painel nunca é indexado (marca provisória: %s)",
  async (isProvisional) => {
    brand.isProvisional = isProvisional;
    const { generateMetadata } = await import("./layout");
    const metadata = await generateMetadata();

    expect(metadata.robots).toEqual({ index: false, follow: false });
    expect(metadata.title).toEqual({
      default: "Painel Açaí do João",
      template: "%s · Painel Açaí do João",
    });
  },
);

test("inox em português, sem nada da loja", async () => {
  const { default: AdminLayout } = await import("./layout");
  const html = renderToString(AdminLayout({ children: "conteúdo" }));

  expect(html).toMatch(
    /<html lang="pt-BR" data-theme="cozinha" class="fontes scroll-py-4"><head><\/head><body class="antialiased">conteúdo<\/body><\/html>/,
  );
  expect(html).not.toMatch(/carrinho|sacola|demonstração/i);
});

test.each([true, false])(
  "o robots.txt não bloqueia /admin (marca provisória: %s)",
  async (isProvisional) => {
    brand.isProvisional = isProvisional;
    const { default: robots } = await import("../robots");
    const blocked = [robots().rules]
      .flat()
      .flatMap((rule) => rule.disallow ?? []);

    // Bloqueado, o buscador não leria o noindex.
    expect(blocked.filter((path) => "/admin/login".startsWith(path))).toEqual([]);
  },
);
