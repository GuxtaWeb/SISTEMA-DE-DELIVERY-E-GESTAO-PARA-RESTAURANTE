import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { demoCatalog } from "@/services/demo/catalog";
import { toMenuEntry } from "@/lib/catalog/menu-filter";
import { storeNav } from "@/lib/catalog/store-nav";
import { demoRestaurant } from "@/services/demo/restaurant";
import { CartNotice } from "./cart/cart-notice";
import { CategoryPots } from "./home/category-pots";
import { MenuBrowser } from "./menu/menu-browser";
import { MenuStage } from "./menu/menu-stage";
import { listTopics, NO_MENU } from "./menu/menu-topics";
import { SiteFooter } from "./site-footer";
import { StoreNavProvider } from "./store-nav-context";

vi.mock("next/cache", () => ({ io: async () => {} }));
vi.mock("./header/cart-button", () => ({ CartButton: () => null }));
vi.mock("./address-reader", () => ({ AddressReader: () => null }));

const emptyCatalog = { categories: [], products: [] };

test("rodapé sem categorias leva à privacidade e não mostra a coluna do cardápio", () => {
  const html = renderToString(
    createElement(SiteFooter, { restaurant: demoRestaurant, categories: [] }),
  );

  expect(html).toContain('aria-label="Loja"');
  expect(html).toContain('href="/privacidade"');
  expect(html).not.toContain('aria-label="Cardápio"');
});

test("rodapé só promete entrega quando há entrega", () => {
  const footer = (zones: typeof demoRestaurant.delivery.zones) =>
    renderToString(
      createElement(SiteFooter, {
        restaurant: {
          ...demoRestaurant,
          delivery: { ...demoRestaurant.delivery, zones },
        },
        categories: [],
      }),
    );

  expect(footer(demoRestaurant.delivery.zones)).toContain("A gente entrega.");
  expect(footer([])).not.toContain("A gente entrega.");
  expect(footer([])).toContain("A gente cozinha.");
});

test("sem categorias, não há seção de tachos", () => {
  const html = renderToString(
    createElement(CategoryPots, { catalog: emptyCatalog }),
  );

  expect(html).toBe("");
});

test("categoria sem descrição não deixa parágrafo vazio", () => {
  const [category] = demoCatalog.categories;
  const topics = listTopics({
    categories: [{ ...category, description: "" }],
    products: demoCatalog.products,
  });
  const product = demoCatalog.products.find(
    ({ categoryId }) => categoryId === category.id,
  )!;
  const stageProps = {
    topics: topics.categories,
    active: topics.categories[0],
    header: null,
    status: null,
    children: null,
  };
  const stage = renderToString(createElement(MenuStage, stageProps));
  const browser = renderToString(
    createElement(MenuBrowser, {
      topics,
      items: [{ entry: toMenuEntry(product, category), card: null }],
      header: null,
      status: null,
    }),
  );

  expect(stage).not.toMatch(/<p[^>]*><\/p>/);
  expect(browser).not.toMatch(/<p[^>]*><\/p>/);
});

test("escolha sem foto não deixa a sombra de um prato que não existe", () => {
  const { all } = listTopics(emptyCatalog);
  const render = (images: typeof all.images) => {
    const active = { ...all, images };
    const props = {
      topics: [active],
      active,
      header: null,
      status: null,
      children: null,
    };
    return renderToString(createElement(MenuStage, props));
  };
  const [{ image }] = demoCatalog.products;

  // A sombra vem com o prato, e só ele leva esta marca.
  expect(render([image!])).toContain("data-first");
  expect(render([])).not.toContain("data-first");
});

test("carrinho vazio só convida ao cardápio que existe", () => {
  const notice = (catalog: typeof demoCatalog) => {
    const props = {
      nav: storeNav(catalog, demoRestaurant),
      children: createElement(CartNotice, { status: "empty", retry: () => {} }),
    };
    return renderToString(createElement(StoreNavProvider, props));
  };

  expect(notice(demoCatalog)).toContain('href="/cardapio"');
  expect(notice(emptyCatalog)).not.toContain('href="/cardapio"');
  expect(notice(emptyCatalog)).toContain(NO_MENU);
});

test("sem promoção, o cardápio não mostra o filtro dela", () => {
  const [category] = demoCatalog.categories;
  const browser = (promoPriceCents: number | null) => {
    const product = { ...demoCatalog.products[0], promoPriceCents };
    return renderToString(
      createElement(MenuBrowser, {
        topics: listTopics({ categories: [category], products: [product] }),
        items: [{ entry: toMenuEntry(product, category), card: null }],
        header: null,
        status: null,
      }),
    );
  };

  expect(browser(1)).toContain("Promoções");
  expect(browser(null)).not.toContain("Promoções");
});
