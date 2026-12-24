import { afterEach, beforeEach, expect, test, vi } from "vitest";

const location = { replace: vi.fn(), reload: vi.fn() };
let view: EventTarget & { location: typeof location };

/** Um documento novo: o módulo começa do zero, como depois de recarregar. */
async function newDocument() {
  vi.resetModules();
  view = Object.assign(new EventTarget(), { location });
  vi.stubGlobal("window", view);
  return import("./panel-exit");
}

beforeEach(() => {
  location.replace.mockReset();
  location.reload.mockReset();
});
afterEach(() => vi.unstubAllGlobals());

const restore = (persisted: boolean) =>
  view.dispatchEvent(
    Object.assign(new Event("pageshow"), { persisted }) as Event,
  );

test("a entrada aberta direto não recarrega", async () => {
  const exit = await newDocument();
  exit.leaveIfPanelWasHere();

  expect(location.replace).not.toHaveBeenCalled();
});

test("depois do painel, a entrada troca de documento, sem laço", async () => {
  const before = await newDocument();
  before.markPanel();
  before.leaveIfPanelWasHere();
  expect(location.replace.mock.calls).toEqual([["/admin/login"]]);

  // O documento novo não tem a marca.
  const after = await newDocument();
  after.leaveIfPanelWasHere();
  expect(location.replace).toHaveBeenCalledOnce();

  // Quem entra de novo e perde a sessão outra vez passa pelo mesmo caminho.
  after.markPanel();
  after.leaveIfPanelWasHere();
  expect(location.replace).toHaveBeenCalledTimes(2);
});

test("o documento velho trazido de volta pelo navegador recarrega", async () => {
  const exit = await newDocument();
  exit.goToLogin();

  restore(false);
  expect(location.reload).not.toHaveBeenCalled();
  restore(true);
  expect(location.reload).toHaveBeenCalled();
});
