import { expect, test } from "vitest";
import { noticeTop } from "./notice-top";

test("o aviso fica abaixo do mais baixo entre cabeçalho e faixas", () => {
  expect(noticeTop([114, 180], 740)).toBe(188);
  expect(noticeTop([], 740)).toBe(8);
  // Cabeçalho rolado para fora da tela.
  expect(noticeTop([-40], 360)).toBe(8);
});

test("com quase nada de tela sobrando, ainda aparece o começo do aviso", () => {
  expect(noticeTop([570], 740)).toBe(578);
  expect(noticeTop([730], 740)).toBe(612);
});
