import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { expect, test } from "vitest";
import { acts } from "@/lib/opening/acts";
import { Opening } from "./opening";

const html = renderToString(createElement(Opening, null, "convite"));
const buttons = html.match(/<button.*?<\/button>/g) ?? [];

test("uma aba por ato, com a primeira marcada", () => {
  const tabs = acts.map(({ word }) =>
    buttons.filter((button) => button.endsWith(`>${word}</button>`)),
  );

  expect(tabs.map((found) => found.length)).toEqual(acts.map(() => 1));
  expect(tabs.map(([tab]) => tab.includes('aria-current="true"'))).toEqual(
    acts.map((_, order) => order === 0),
  );
});

test("setas e pausa têm nome para quem não vê a tela", () => {
  for (const name of [
    "Hambúrguer anterior",
    "Próximo hambúrguer",
    "Pausar a animação",
  ]) {
    expect(html).toContain(`aria-label="${name}"`);
  }
});

test("a página chega só com as imagens do primeiro ato", () => {
  const [first, ...others] = acts;

  expect(html).toContain(first.burger.picture.src);
  expect(html).toContain(`alt="${first.burger.alt}"`);
  for (const { burger } of others) expect(html).not.toContain(burger.alt);
});

test("o convite e o aviso das imagens ficam na abertura", () => {
  expect(html).toContain("convite");
  expect(html).toContain("Imagens ilustrativas");
});
