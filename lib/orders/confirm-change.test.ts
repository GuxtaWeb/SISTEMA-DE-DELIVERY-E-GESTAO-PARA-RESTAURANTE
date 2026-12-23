import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { confirmChange, UnconfirmedError } from "./confirm-change";

const failure = new Error("rede");
const reread = vi.fn();

const run = (send: () => Promise<never>, isFinal = () => false) =>
  confirmChange<string>({ to: "confirmed", send, reread, isFinal });
const fails = () => Promise.reject(failure);
const hangs = () => new Promise<never>(() => {});

beforeEach(() => {
  vi.useFakeTimers();
  reread.mockReset();
});
afterEach(() => vi.useRealTimers());

test("com resposta, não relê e não deixa temporizador", async () => {
  const answer = { result: "stale" as const, status: "cancelled" };

  expect(
    await confirmChange({
      to: "confirmed",
      send: async () => answer,
      reread,
      isFinal: () => false,
    }),
  ).toBe(answer);
  expect(reread).not.toHaveBeenCalled();
  expect(vi.getTimerCount()).toBe(0);
});

test("falhou, mas o pedido já está no destino: salvou", async () => {
  reread.mockResolvedValue("confirmed");

  expect(await run(fails)).toEqual({ result: "ok", status: "confirmed" });
});

test("falhou e a releitura mostra que não mudou: não salvou", async () => {
  reread.mockResolvedValue("pending");

  await expect(run(fails)).rejects.toBe(failure);
});

test("sem releitura, não se sabe", async () => {
  reread.mockResolvedValue(null);

  await expect(run(fails)).rejects.toBeInstanceOf(UnconfirmedError);
});

test.each([
  ["pending", "não se sabe"],
  ["confirmed", "salvou"],
])("passou do prazo, releitura em %s: %s", async (status) => {
  reread.mockResolvedValue(status);
  const outcome = run(hangs).then(
    ({ result }) => result,
    (error) => error.constructor,
  );
  await vi.advanceTimersByTimeAsync(15_000);

  expect(await outcome).toBe(status === "confirmed" ? "ok" : UnconfirmedError);
});

test("erro que reler não resolve passa direto", async () => {
  await expect(run(fails, () => true)).rejects.toBe(failure);
  expect(reread).not.toHaveBeenCalled();
});
