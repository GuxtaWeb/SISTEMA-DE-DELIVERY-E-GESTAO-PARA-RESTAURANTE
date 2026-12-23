import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { demoShowcase } from "@/services/demo/showcase";
import { BannerScenery } from "./banner-scenery";

const render = (particles: (typeof demoShowcase)[number]["particles"]) =>
  renderToStaticMarkup(
    createElement(BannerScenery, {
      slides: [{ ...demoShowcase[0], ingredients: [], particles }],
      index: 0,
      isWanted: () => false,
      hasBurst: true,
    }),
  );

const count = (html: string) => html.match(/<img/g)?.length ?? 0;

test("com migalhas, o clarão e as quinze peças", () => {
  // Uma imagem é a miniatura do prato.
  expect(count(render(demoShowcase[0].particles))).toBe(1 + 1 + 15);
});

test("sem migalhas, só o clarão", () => {
  const html = render([]);

  expect(html).toContain("clarao.webp");
  expect(count(html)).toBe(1 + 1);
});
