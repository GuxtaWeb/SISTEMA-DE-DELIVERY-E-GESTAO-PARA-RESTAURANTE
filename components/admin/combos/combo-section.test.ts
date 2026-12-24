import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { sceneIds } from "@/lib/scenes/scenes";
import type { PanelProduct } from "@/types/panel";
import { ComboEditor } from "./combo-editor";
import { ComboSection } from "./combo-section";

vi.mock("@/app/admin/(painel)/promocoes/combo-actions", () => ({}));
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

const item: PanelProduct = {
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

const combo: PanelProduct = {
  ...item,
  id: "k",
  kind: "combo",
  name: "Combo Casal",
  priceCents: 3500,
  comboItems: [{ productId: "p", quantity: 2 }],
};

const section = (products: PanelProduct[]) =>
  renderToString(
    createElement(ComboSection, {
      products,
      categories,
      timeZone: "America/Sao_Paulo",
      now: new Date("2026-12-24T12:00:00Z"),
    }),
  );

const editor = (value?: PanelProduct) =>
  renderToString(
    createElement(ComboEditor, {
      combo: value,
      products: [item, combo],
      categories,
      timeZone: "America/Sao_Paulo",
    }),
  );

test("a lista mostra a economia, o aviso de escondido e o vazio", () => {
  const html = section([item, combo]);
  expect(html).toContain('href="/admin/promocoes/combos/k"');
  expect(html).toContain("O cliente economiza");
  expect(section([{ ...item, isActive: false }, combo])).toContain(
    "X-Salada está escondido: na loja o combo aparece esgotado",
  );
  expect(section([item])).toContain("Nenhum combo ainda.");
});

test("o combo salvo abre com os itens, a conta, a prévia inerte e o apagar", () => {
  const html = editor(combo);
  expect(html).toContain('aria-label="Aumentar a quantidade de X-Salada"');
  expect(html).toContain("o cliente economiza");
  expect(html).toContain('inert=""');
  expect(html).not.toContain('href="/produto/');
  expect(html).toContain("Apagar combo</button>");
});

test("o combo novo vem vazio e sem apagar", () => {
  const html = editor();
  expect(html).toContain("Nenhum produto escolhido.");
  expect(html).not.toContain("Apagar combo");
});
