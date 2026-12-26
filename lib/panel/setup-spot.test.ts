import { expect, test, vi } from "vitest";
import {
  asksForSetup,
  enterSetup,
  setupHref,
  showSetup,
  withoutSetup,
} from "./setup-spot";

test("sem a lista na tela, é preciso ir até ela", () => {
  expect(showSetup()).toBe(false);
});

test("só a lista à vista responde, e a escondida não a derruba ao sair", () => {
  const hidden = vi.fn();
  const visible = vi.fn();
  const leaveHidden = enterSetup(hidden);
  const leaveVisible = enterSetup(visible);
  leaveHidden();

  expect(showSetup()).toBe(true);
  expect(visible).toHaveBeenCalledOnce();
  expect(hidden).not.toHaveBeenCalled();

  leaveVisible();
  expect(showSetup()).toBe(false);
});

test("o endereço pede a lista; o do menu, não", () => {
  const params = (href: string) => new URL(href, "http://x").searchParams;

  expect(asksForSetup(params(setupHref))).toBe(true);
  expect(asksForSetup(params("/admin/dashboard"))).toBe(false);
});

test("atendido, o pedido sai do endereço e o resto fica", () => {
  const clean = (path: string) => withoutSetup(`http://x${path}`);

  expect(clean(setupHref)).toBe("/admin/dashboard");
  expect(clean("/admin/dashboard?periodo=7&falta=1&de=2026-01-02#a")).toBe(
    "/admin/dashboard?periodo=7&de=2026-01-02#a",
  );
});

test("sem pedido, ou já em outra tela, o endereço não muda", () => {
  const clean = (path: string) => withoutSetup(`http://x${path}`);

  expect(clean("/admin/dashboard?periodo=7")).toBeNull();
  expect(clean("/admin/pedidos?falta=1")).toBeNull();
});
