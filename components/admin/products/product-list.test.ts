import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { sceneIds } from "@/lib/scenes/scenes";
import type { PanelCategory, PanelProduct } from "@/types/panel";
import { ProductList } from "./product-list";

vi.mock("@/app/admin/(painel)/produtos/actions", () => ({}));

const category: PanelCategory = {
  id: "c",
  slug: "lanches",
  name: "Lanches",
  description: "",
  sceneId: sceneIds[0],
  isActive: false,
  productCount: 2,
  slideCount: 0,
};

const product: PanelProduct = {
  id: "p",
  slug: "x",
  kind: "simple",
  categoryId: "c",
  name: "X-Salada",
  description: "Pão",
  sceneId: null,
  photo: null,
  priceCents: 2000,
  promoPriceCents: 1500,
  promoStartsAt: null,
  promoEndsAt: null,
  badge: "Da casa",
  isActive: true,
  isAvailable: true,
  isFeatured: false,
  isBestSeller: false,
  groupIds: [],
  comboItems: [],
  comboNames: [],
  slideCount: 0,
};

const render = (products: PanelProduct[], categories = [category]) =>
  renderToString(
    createElement(ProductList, {
      products,
      categories,
      timeZone: "America/Sao_Paulo",
      now: "2026-12-24T12:00:00Z",
    }),
  );

test("lista por categoria, com preço riscado e as duas chaves", () => {
  const html = render([
    product,
    { ...product, id: "k", kind: "combo", name: "Combo da casa" },
  ]);

  expect(html).toContain("Categoria escondida");
  expect(html).toContain("Esgotado hoje");
  expect(html).toContain("Aparece no cardápio");
  expect(html).toContain("<s ");
  expect(html).toContain("Da casa");
  expect(html).toContain('href="/admin/produtos/p"');
  expect(html).not.toContain('href="/admin/produtos/k"');
  expect(html).toContain('href="/admin/promocoes/combos/k"');
});

test("cada categoria vem em uma lista que dá para reordenar", () => {
  const html = render([product]);

  expect(html).toContain('aria-label="Produtos de Lanches"');
  expect(html).toContain('aria-label="Reordenar X-Salada"');
});

test("vazio sem categoria e vazio sem produto", () => {
  expect(render([], [])).toContain("Criar a primeira categoria");
  expect(render([])).toContain("Criar o primeiro produto");
});
