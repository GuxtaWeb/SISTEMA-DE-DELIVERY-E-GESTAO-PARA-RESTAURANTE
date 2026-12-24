import { describe, expect, test, vi } from "vitest";
import { leaveGuard, linkToGuard, nextQuestion } from "./leave-guard";

const HERE = "https://loja.exemplo/admin/produtos?x=1";
const tap = {
  button: 0,
  metaKey: false,
  ctrlKey: false,
  shiftKey: false,
  altKey: false,
  defaultPrevented: false,
};
const link = (href: string, more = {}) => ({
  href,
  target: "",
  isDownload: false,
  ...more,
});

describe("quais cliques a proteção de saída segura", () => {
  test("outra tela do painel e a loja", () => {
    expect(linkToGuard(tap, link("/admin/pedidos?pedido=3"), HERE)).toBe(
      "/admin/pedidos?pedido=3",
    );
    expect(linkToGuard(tap, link("https://loja.exemplo/"), HERE)).toBe("/");
    expect(linkToGuard(tap, link("/admin/produtos"), HERE)).toBe(
      "/admin/produtos",
    );
  });

  test.each([
    ["aba nova", tap, link("/x", { target: "_blank" })],
    ["tecla junto", { ...tap, ctrlKey: true }, link("/x")],
    ["botão do meio", { ...tap, button: 1 }, link("/x")],
    ["já tratado", { ...tap, defaultPrevented: true }, link("/x")],
    ["download", tap, link("/x", { isDownload: true })],
    ["outro site", tap, link("https://wa.me/55")],
    ["telefone", tap, link("tel:+5511999999999")],
    ["âncora", tap, link("#conteudo")],
    ["a própria tela", tap, link("/admin/produtos?x=1")],
  ])("não segura: %s", (_, click, to) => {
    expect(linkToGuard(click, to, HERE)).toBeNull();
  });
});

test("sem mudança, pedir para sair segue direto", () => {
  const proceed = vi.fn();
  expect(leaveGuard.isDirty()).toBe(false);
  leaveGuard.ask(proceed);
  expect(proceed).toHaveBeenCalledOnce();
});

test("perguntar de novo com a pergunta aberta não troca a origem do foco", () => {
  const field = {} as Element;
  const button = {} as Element;
  const first = nextQuestion(null, () => {}, field);
  const proceed = () => {};
  expect(nextQuestion(first, proceed, button)).toEqual({
    proceed,
    focus: field,
  });
});
