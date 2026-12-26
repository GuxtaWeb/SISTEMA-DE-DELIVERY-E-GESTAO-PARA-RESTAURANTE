import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { expect, test, vi } from "vitest";
import type { PanelSlide } from "@/types/panel";
import { SlideEditor } from "./slide-editor";

vi.mock("@/app/admin/(painel)/promocoes/slide-actions", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({}), notFound: vi.fn() }));

const slide: PanelSlide = {
  id: "s",
  sceneId: "brasa",
  eyebrow: "Da casa",
  title: ["X-Bacon"],
  description: "Bom",
  photo: null,
  productId: null,
  categoryId: "c",
  primaryLabel: "Ver",
  secondaryLabel: null,
  ingredients: [
    { photo: { path: "ingredients/tomate.webp", width: 1, height: 1, src: "http://x/t.webp" }, scale: null, rotation: null },
  ],
  particles: [],
  isActive: true,
};

const render = (value?: PanelSlide) =>
  renderToString(
    createElement(SlideEditor, {
      slide: value,
      slides: [slide],
      products: [],
      categories: [],
    }),
  );

test("o slide novo pede o produto, sem apagar", () => {
  const html = render();
  expect(html).toContain("Escolher produto ou combo");
  expect(html).toContain("Criar slide");
  expect(html).not.toContain("Apagar slide");
});

test("o salvo abre com os ingredientes, a prévia inerte com resumo e o apagar", () => {
  const html = render(slide);
  expect(html).toContain('aria-label="Reordenar tomate"');
  expect(html).toContain('aria-label="Prévia do slide: Da casa. X-Bacon. Bom. Botão: Ver. Sem foto"');
  expect(html).toContain('inert=""');
  expect(html).toContain("Apagar slide</button>");
});
