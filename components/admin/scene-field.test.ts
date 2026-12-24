import { createElement, type ComponentProps } from "react";
import { renderToString } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { sceneIds, scenes } from "@/lib/scenes/scenes";
import { SceneField } from "./scene-field";

const render = (props: Partial<ComponentProps<typeof SceneField>> = {}) =>
  renderToString(
    createElement(SceneField, {
      label: "Visual",
      value: "milho",
      onValueChange: vi.fn(),
      ...props,
    }),
  ).replaceAll("<!-- -->", "");

test("um grupo de rádio com um visual por cena, todos do mesmo nome", () => {
  const html = render();
  const radios = html.match(/<input\b[^>]*type="radio"[^>]*>/g) ?? [];

  expect(html).toContain("<fieldset");
  expect(html).toMatch(/<legend\b[^>]*>Visual<\/legend>/);
  expect(radios).toHaveLength(sceneIds.length);
  expect(new Set(radios.map((radio) => /name="([^"]+)"/.exec(radio)![1])).size)
    .toBe(1);
  expect(radios.filter((radio) => radio.includes("checked"))).toEqual([
    expect.stringContaining('value="milho"'),
  ]);
  for (const id of sceneIds) {
    expect(html).toContain(scenes[id].name);
    expect(html).toContain(scenes[id].goodFor);
  }
});

test("o erro toma o lugar da ajuda e é ligado ao grupo", () => {
  const html = render({ hint: "As cores", error: "Escolha o visual" });
  const describedBy = /<fieldset\b[^>]*aria-describedby="([^"]+)"/.exec(html);

  expect(html).toContain("Escolha o visual");
  expect(html).not.toContain("As cores");
  expect(html).toContain(`id="${describedBy![1]}"`);
});
