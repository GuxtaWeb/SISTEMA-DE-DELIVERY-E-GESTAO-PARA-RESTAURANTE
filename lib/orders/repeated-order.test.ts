import { afterEach, beforeEach, expect, test, vi } from "vitest";

const stored = new Map<string, string>();

beforeEach(() => {
  stored.clear();
  vi.resetModules();
  vi.stubGlobal("sessionStorage", {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => stored.set(key, value),
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/** Importar de novo é recarregar a página. */
const reload = () => {
  vi.resetModules();
  return import("./repeated-order");
};

test("a marca vale para aquele pedido e sobrevive a recarregar", async () => {
  (await reload()).markRepeated("a");
  const { wasRepeated } = await reload();

  expect(wasRepeated("a")).toBe(true);
  expect(wasRepeated("b")).toBe(false);
});

test("com o armazenamento bloqueado, vale nesta página", async () => {
  vi.stubGlobal("sessionStorage", undefined);
  const { markRepeated, wasRepeated } = await reload();

  expect(wasRepeated("a")).toBe(false);
  markRepeated("a");
  expect(wasRepeated("a")).toBe(true);
});
