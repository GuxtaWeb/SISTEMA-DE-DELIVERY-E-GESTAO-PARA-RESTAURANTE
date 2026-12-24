import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { expect, test } from "vitest";
import type { BrandLogo } from "@/types/restaurant";
import { Logo } from "./logo";

const render = (size: Partial<BrandLogo> | null) =>
  renderToString(
    createElement(Logo, {
      brand: {
        name: "Açaí do João",
        description: "",
        logo: size && {
          src: "/logo.png",
          width: 100,
          height: 100,
          plate: "dark",
          crop: null,
          ...size,
        },
      },
    }),
  );

test("sem logotipo, o símbolo e o nome", () => {
  const html = render(null);

  expect(html).toContain("<svg");
  expect(html).not.toContain("<img");
});

test("três linhas encolhem para caber na altura do cabeçalho", () => {
  const html = renderToString(
    createElement(Logo, {
      brand: { name: "Łódź Bistrô Chișinău", description: "", logo: null },
      fits: 5,
    }),
  );

  expect(html).toContain("--tallest:0.75em");
  expect(render(null)).toContain("--tallest:1em");
});

test.each([
  ["quadrado", { width: 100, height: 100 }],
  ["em pé, 1:5", { width: 20, height: 100 }],
])("%s entra no lugar do símbolo, com o nome", (_, size) => {
  const html = render(size);

  expect(html).toMatch(/<img[^>]*alt=""/);
  expect(html).not.toContain("<svg");
  expect(html).toContain("Açaí do João");
});

test("largo, 10:1, entra sozinho e leva o nome do restaurante", () => {
  const html = render({ width: 1000, height: 100 });

  expect(html).toMatch(/<img[^>]*alt="Açaí do João"/);
  expect(html.match(/Açaí/g)).toHaveLength(1);
  expect(html).toContain("aspect-ratio:10.0000");
});
