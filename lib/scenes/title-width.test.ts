import { expect, test } from "vitest";
import { titleWidth } from "./title-width";

// Frases medidas inteiras no navegador, com corpo 1.
test.each([
  ["está no fogo", 7.16],
  ["Não achamos", 8.02],
  ["Pão de queijo", 7.79],
  ["Hambúrguer", 7.43],
  ["Moqueca", 5.43],
])("%j ocupa %d vezes o corpo da fonte", (line, measured) => {
  const error = Math.abs(titleWidth(line) - measured) / measured;
  expect(error).toBeLessThan(0.015);
});

test("letra fora da tabela conta como a mais larga, para o título não cortar", () => {
  expect(titleWidth("漢")).toBeGreaterThanOrEqual(titleWidth("W"));
});
