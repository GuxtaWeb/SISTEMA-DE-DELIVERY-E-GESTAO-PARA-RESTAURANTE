import { renderToString } from "react-dom/server";
import { expect, test, vi } from "vitest";
import LoginPage from "./page";

const isLoginOpen = vi.hoisted(() => vi.fn());
vi.mock("@/services/auth", () => ({ isLoginOpen, signIn: vi.fn() }));
vi.mock("@/services/restaurant", () => ({
  getBrand: async () => ({ name: "Tacho" }),
}));

const render = async () => renderToString(await LoginPage());

test("aberta: mostra o formulário", async () => {
  isLoginOpen.mockReturnValue(true);
  const html = await render();

  expect(html).toContain("<form");
  expect(html).not.toContain("A entrada não está ligada");
  expect(html).toContain("Ir para a loja");
});

test("fechada: avisa, sem campo nem botão e sem citar variável", async () => {
  isLoginOpen.mockReturnValue(false);
  const html = await render();

  expect(html).toContain("A entrada não está ligada");
  expect(html).not.toMatch(/<(form|input|button)\b/);
  expect(html).not.toMatch(/SUPABASE|NEXT_PUBLIC|\.env/);
  expect(html).toContain("Ir para a loja");
});
