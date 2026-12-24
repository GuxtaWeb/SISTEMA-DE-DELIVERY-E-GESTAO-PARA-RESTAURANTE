import { expect, test } from "vitest";
import { noticeRoom, noticeTop } from "./notice-top";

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

test("a pilha de avisos para antes da barra de salvar", () => {
  const bar = { top: 295, bottom: 360 };
  expect(noticeRoom(150, 360, [bar], 16)).toBe(137);
  expect(noticeRoom(150, 740, [], 16)).toBe(582);
  // Formulário rolado para cima do aviso: a barra dele não conta.
  expect(noticeRoom(150, 740, [{ top: 20, bottom: 90 }], 16)).toBe(582);
});

test("sem espaço acima da barra, cabe ao menos um aviso, na letra de quem usa", () => {
  const bar = { top: 295, bottom: 360 };
  expect(noticeRoom(260, 360, [bar], 16)).toBe(64);
  expect(noticeRoom(260, 360, [bar], 32)).toBe(92);
});
