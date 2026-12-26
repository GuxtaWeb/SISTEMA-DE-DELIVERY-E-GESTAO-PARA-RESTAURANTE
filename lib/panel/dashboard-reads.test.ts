import { beforeEach, expect, test, vi } from "vitest";
import { attempt, createSalesReader } from "./dashboard-reads";

const next = vi.hoisted(() => ({ rethrow: vi.fn() }));

vi.mock("next/navigation", () => ({ unstable_rethrow: next.rethrow }));

beforeEach(() => {
  next.rethrow.mockReset();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

test("o mesmo período é lido uma vez só", async () => {
  const read = vi.fn(async () => "lido");
  const sales = createSalesReader(read);

  await Promise.all([
    sales("2026-12-24", "2026-12-24"),
    sales("2026-12-24", "2026-12-24"),
    sales("2026-12-01", "2026-12-24"),
  ]);

  expect(read.mock.calls).toEqual([
    [{ from: "2026-12-24", to: "2026-12-24" }],
    [{ from: "2026-12-01", to: "2026-12-24" }],
  ]);
});

test("falha vira nulo, e o registro só tem o código", async () => {
  const error = new Error("Não deu para ler as vendas (57014).");

  expect(await attempt(Promise.reject(error))).toBeNull();
  expect(vi.mocked(console.error).mock.calls).toEqual([
    ["Não deu para ler as vendas.", { code: "57014" }],
  ]);
});

test("mensagem de outra origem não vai ao registro", async () => {
  await attempt(Promise.reject(new Error("Ana 11900000001")));

  expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain(
    "Ana",
  );
});

test("o desvio do Next segue adiante", async () => {
  const redirect = new Error("NEXT_REDIRECT");
  next.rethrow.mockImplementation((error) => {
    throw error;
  });

  await expect(attempt(Promise.reject(redirect))).rejects.toBe(redirect);
  expect(console.error).not.toHaveBeenCalled();
});

test("outra leitura tem o próprio nome no registro", async () => {
  const error = new Error("Não deu para ler o cadastro (57014).");

  expect(await attempt(Promise.reject(error), "o cadastro")).toBeNull();
  expect(console.error).toHaveBeenCalledExactlyOnceWith(
    "Não deu para ler o cadastro.",
    { code: "57014" },
  );
});
