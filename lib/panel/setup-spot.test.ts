import { expect, test, vi } from "vitest";
import { asksForSetup, enterSetup, setupHref, showSetup } from "./setup-spot";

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
