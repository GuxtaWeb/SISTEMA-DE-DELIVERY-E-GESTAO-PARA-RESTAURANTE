import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { expect, test, vi } from "vitest";
import LoginPage from "./page";

const isLoginOpen = vi.hoisted(() => vi.fn());
vi.mock("@/services/auth", () => ({ isLoginOpen, signIn: vi.fn() }));
vi.mock("@/config/brand", () => ({ brand: { name: "Tacho" } }));

const render = () => renderToString(createElement(LoginPage));

test("aberta: mostra o formulário", () => {
  isLoginOpen.mockReturnValue(true);
  const html = render();

  expect(html).toContain("<form");
  expect(html).not.toContain("A entrada não está ligada");
  expect(html).toContain("Ir para a loja");
});

test("fechada: avisa, sem campo nem botão e sem citar variável", () => {
  isLoginOpen.mockReturnValue(false);
  const html = render();

  expect(html).toContain("A entrada não está ligada");
  expect(html).not.toMatch(/<(form|input|button)\b/);
  expect(html).not.toMatch(/SUPABASE|NEXT_PUBLIC|\.env/);
  expect(html).toContain("Ir para a loja");
});
