import { isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToString } from "react-dom/server";
import { beforeEach, expect, test, vi } from "vitest";
import { getCatalog } from "@/services/catalog";
import { demoCatalog } from "@/services/demo/catalog";
import { demoShowcase } from "@/services/demo/showcase";
import { getShowcase } from "@/services/showcase";
import HomePage from "./page";

vi.mock("next/cache", () => ({ io: async () => {} }));
vi.mock("@/services/showcase", () => ({ getShowcase: vi.fn() }));
vi.mock("@/components/store/banner/banner", () => ({ Banner: () => "banner" }));
vi.mock("@/components/store/header/store-header", () => ({
  StoreHeader: () => null,
}));
vi.mock("@/components/store/cart/cart-bar", () => ({ CartBar: () => null }));
vi.mock("@/services/catalog", () => ({ getCatalog: vi.fn() }));

beforeEach(() => {
  vi.mocked(getShowcase).mockResolvedValue(demoShowcase);
  vi.mocked(getCatalog).mockResolvedValue(demoCatalog);
});

/** Procura na árvore, sem renderizar, o elemento com slides. */
function findBanner(node: ReactNode): ReactElement | undefined {
  if (Array.isArray(node)) return node.map(findBanner).find(Boolean);
  if (!isValidElement<{ slides?: unknown; children?: ReactNode }>(node)) return;
  return node.props.slides ? node : findBanner(node.props.children);
}

const countH1 = (html: string) => html.match(/<h1/g)?.length;

test("com slides, o banner e o título escondido", async () => {
  const html = renderToString(await HomePage());

  expect(countH1(html)).toBe(1);
  expect(html).toContain("cardápio, pedidos e entrega</h1>");
  expect(html).toContain("banner");
});

test("sem slides, a abertura com o convite ao cardápio", async () => {
  vi.mocked(getShowcase).mockResolvedValue([]);
  const html = renderToString(await HomePage());

  expect(countH1(html)).toBe(1);
  expect(html).toContain("cardápio, pedidos e entrega</h1>");
  expect(html).toContain('aria-label="Destaques da casa"');
  expect(html).toContain("Imagens ilustrativas");
  expect(html).toMatch(/<a[^>]*href="\/cardapio"[^>]*>Ver o cardápio<\/a>/);
  expect(html).toContain("data-above-bars");
});

test("sem produto, nem com slides há convite ao cardápio", async () => {
  vi.mocked(getCatalog).mockResolvedValue({ categories: [], products: [] });
  const html = renderToString(await HomePage());

  expect(countH1(html)).toBe(1);
  expect(html).toContain("O cardápio ainda está sendo montado.");
  expect(html).not.toContain("banner");
  expect(html).not.toContain("Ver o cardápio");
  expect(html).not.toContain("O que vai ser hoje?");
});

test("lista de slides mudada recomeça o banner", async () => {
  const before = findBanner(await HomePage())?.key;
  vi.mocked(getShowcase).mockResolvedValue(demoShowcase.slice(1));
  const after = findBanner(await HomePage())?.key;

  expect(before).toBeTruthy();
  expect(after).not.toBe(before);
});
