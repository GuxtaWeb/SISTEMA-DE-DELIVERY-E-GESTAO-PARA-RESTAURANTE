import { renderToString } from "react-dom/server";
import { beforeEach, expect, test, vi } from "vitest";
import { describeMenu } from "@/components/store/menu/menu-topics";
import { getCatalog } from "@/services/catalog";
import { demoCatalog } from "@/services/demo/catalog";
import MenuPage, { generateMetadata } from "./page";

vi.mock("next/cache", () => ({ io: async () => {} }));
vi.mock("@/services/catalog", () => ({ getCatalog: vi.fn() }));
vi.mock("@/components/store/address-reader", () => ({
  AddressReader: () => null,
}));
vi.mock("@/components/store/header/store-header", () => ({
  StoreHeader: () => null,
}));
vi.mock("@/components/store/cart/cart-bar", () => ({ CartBar: () => null }));

beforeEach(() => {
  vi.mocked(getCatalog).mockResolvedValue(demoCatalog);
});

test("os metadados do cardápio seguem as categorias", async () => {
  expect(await generateMetadata()).toEqual({
    title: "Cardápio",
    description: describeMenu(demoCatalog.categories),
    alternates: { canonical: "/cardapio" },
  });
});

test("sem produto, tela própria no lugar de busca, filtros e contagem", async () => {
  vi.mocked(getCatalog).mockResolvedValue({ categories: [], products: [] });
  const html = renderToString(await MenuPage());

  expect(html.match(/<h1/g)).toHaveLength(1);
  expect(html).toContain("O cardápio ainda está sendo montado.");
  expect(html).toMatch(/<a[^>]*href="\/"[^>]*>Voltar ao início<\/a>/);
  expect(html).not.toContain("<input");
  expect(html).not.toContain("0 opções");
  expect(html).not.toContain("Disponíveis");
});

test("com produto, o cardápio de sempre", async () => {
  const html = renderToString(await MenuPage());

  expect(html).toContain("<input");
  expect(html).toContain("Disponíveis");
});
