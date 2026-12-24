import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { expect, test } from "vitest";
import type { PanelProduct } from "@/types/panel";
import { PromotionSection } from "./promotion-section";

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
  badge: null,
  isActive: true,
  isAvailable: true,
  isFeatured: false,
  isBestSeller: false,
  groupIds: [],
  comboItems: [],
  comboNames: [],
  slideCount: 0,
};

const render = (products: PanelProduct[]) =>
  renderToString(
    createElement(PromotionSection, {
      products,
      categories: [],
      timeZone: "America/Sao_Paulo",
      now: "2026-12-24T12:00:00Z",
    }),
  );

test("mostra só o grupo que tem promoção, com o link do editor certo", () => {
  const html = render([product, { ...product, id: "k", kind: "combo" }]);
  expect(html).toContain("Valendo agora");
  expect(html).not.toContain("Vai começar");
  expect(html).toContain("Vale agora, sem data para acabar");
  expect(html).toContain('href="/admin/produtos/p"');
  expect(html).toContain('href="/admin/promocoes/combos/k"');
});

test("sem promoção, ensina a criar", () => {
  expect(render([{ ...product, promoPriceCents: null }])).toContain("Nenhuma promoção");
});
