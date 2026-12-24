import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { sceneIds } from "@/lib/scenes/scenes";
import type { PanelProduct } from "@/types/panel";
import { ProductEditor } from "./product-editor";

vi.mock("@/app/admin/(painel)/produtos/actions", () => ({}));
vi.mock("@/app/admin/(painel)/produtos/option-group-actions", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({}), notFound: vi.fn() }));

const categories = [
  {
    id: "c",
    slug: "lanches",
    name: "Lanches",
    description: "",
    sceneId: sceneIds[0],
    isActive: true,
    productCount: 1,
    slideCount: 0,
  },
];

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
  promoPriceCents: null,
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

const render = (value?: PanelProduct) =>
  renderToString(
    createElement(ProductEditor, {
      product: value,
      categories,
      optionGroups: [],
      timeZone: "America/Sao_Paulo",
    }),
  );

test("o produto novo vem com os cartões, sem apagar", () => {
  const html = render();

  expect(html).toContain("Usar um grupo que já existe");
  for (const title of ["O produto", "Preço", "Opções", "No cardápio"]) {
    expect(html).toContain(`>${title}</h2>`);
  }
  expect(html).not.toContain("Apagar produto");
});

test("em combo, apagar dá lugar ao motivo", () => {
  expect(render(product)).toContain("Apagar produto</button>");
  const html = render({ ...product, comboNames: ["Família"] });
  expect(html).toContain("Faz parte do combo Família");
  expect(html).not.toContain("Apagar produto</button>");
});

test("a promoção só abre os campos quando há preço promocional", () => {
  expect(render(product)).not.toContain("Preço promocional");
  const html = render({ ...product, promoPriceCents: 1500 });
  expect(html).toContain("Preço promocional");
  expect(html).toContain('type="datetime-local"');
});

test("a prévia é inerte, sem link para a loja, e avisa se está escondido", () => {
  const html = render({ ...product, isActive: false });

  expect(html).toContain("Como sai na loja");
  expect(html).toContain("Escondido: os clientes não veem");
  expect(html).toContain('inert=""');
  expect(html).not.toContain('href="/produto/');
});

test("duplicar só existe no produto salvo", () => {
  expect(render(product)).toContain("Duplicar produto");
  expect(render()).not.toContain("Duplicar produto");
});

test("o visual próprio abre a escolha", () => {
  expect(render(product)).not.toContain("<fieldset");
  expect(render({ ...product, sceneId: sceneIds[1] })).toContain("<fieldset");
});
