import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { beforeEach, expect, test, vi } from "vitest";
import UnknownPage, { instant as unknownInstant } from "./[...rest]/page";
import { logout } from "./actions";
import PanelNotFound from "./not-found";
import PanelPage, { instant } from "./page";

const fake = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  signOut: vi.fn(),
  notFound: vi.fn(),
}));

vi.mock("@/services/auth", () => ({
  requireAdmin: fake.requireAdmin,
  signOut: fake.signOut,
}));
vi.mock("next/navigation", () => ({
  notFound: fake.notFound,
  redirect: (path: string) => {
    throw new Error(`redirect ${path}`);
  },
}));
vi.mock("@/config/brand", () => ({ brand: { name: "Tacho" } }));

beforeEach(() => {
  fake.requireAdmin
    .mockReset()
    .mockResolvedValue({ id: "u1", email: "nome@exemplo.com" });
  fake.signOut.mockReset();
  fake.notFound.mockReset();
});

test("o painel pode esperar o servidor para navegar", () => {
  expect([instant, unknownInstant]).toEqual([false, false]);
});

test("confirma a entrada, sem menu nem número", async () => {
  const html = renderToString(await PanelPage());

  expect(html).toContain("nome@exemplo.com");
  expect(html).toContain("ainda não existem");
  expect(html).toMatch(/<form[^>]*>.*<button type="submit"[^>]*>Sair<\/button>/);
  expect(html).toContain("Ir para a loja");
  expect(html).not.toContain("<nav");
});

test("sem administrador, nada do painel é montado", async () => {
  fake.requireAdmin.mockRejectedValue(new Error("redirect /admin/login"));

  await expect(PanelPage()).rejects.toThrow("redirect /admin/login");
  await expect(UnknownPage()).rejects.toThrow("redirect /admin/login");
  expect(fake.notFound).not.toHaveBeenCalled();
});

test("endereço que não existe: confere quem é e só então 404", async () => {
  await UnknownPage();

  expect(fake.requireAdmin.mock.invocationCallOrder[0]).toBeLessThan(
    fake.notFound.mock.invocationCallOrder[0],
  );
});

test("a 404 do painel volta ao painel", () => {
  const html = renderToString(createElement(PanelNotFound));

  expect(html).toMatch(/<a[^>]*href="\/admin"[^>]*>Voltar ao painel<\/a>/);
});

test("sair encerra a sessão e volta para a entrada", async () => {
  await expect(logout()).rejects.toThrow("redirect /admin/login");
  expect(fake.signOut).toHaveBeenCalledOnce();
});
