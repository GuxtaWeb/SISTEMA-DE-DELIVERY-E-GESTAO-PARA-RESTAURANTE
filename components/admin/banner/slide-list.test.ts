import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { expect, test, vi } from "vitest";
import type { PanelSlide } from "@/types/panel";
import { BannerSection } from "./banner-section";
import { SlideList } from "./slide-list";

vi.mock("@/app/admin/(painel)/promocoes/slide-actions", () => ({}));

const slide: PanelSlide = {
  id: "s",
  sceneId: "brasa",
  eyebrow: "Da casa",
  title: ["X-Bacon", "em dobro"],
  description: "Bom",
  photo: null,
  productId: null,
  categoryId: null,
  primaryLabel: "Pedir",
  secondaryLabel: null,
  ingredients: [],
  particles: [],
  isActive: true,
};

const list = (slides: PanelSlide[]) =>
  renderToString(
    createElement(SlideList, {
      slides,
      statuses: {
        s: { state: "no-photo", image: null, notes: ["Falta a foto."] },
      },
    }),
  );

test("a linha reordena, liga, avisa e apaga e leva ao editor", () => {
  const html = list([slide]);
  expect(html).toContain('aria-label="Reordenar X-Bacon em dobro"');
  expect(html).toContain("Aparece na loja");
  expect(html).toContain("Falta a foto.");
  expect(html).toContain("Apagar");
  expect(html).toContain('href="/admin/promocoes/banner/s"');
  expect(html).toContain('href="/admin/promocoes/banner/novo"');
});

test("vazio", () => {
  expect(list([])).toContain("Nenhum slide no banner.");
});

test("o resumo leva à lista", () => {
  const html = renderToString(
    createElement(BannerSection, { shown: "1 slide aparece na loja", attention: "1 pede atenção" }),
  );
  expect(html).toContain('href="/admin/promocoes/banner"');
  expect(html).toContain("1 pede atenção");
});
