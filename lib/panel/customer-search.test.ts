import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { SessionLostError } from "@/lib/orders/feed";
import type { CustomerList } from "@/types/customer";
import { createCustomerSearch } from "./customer-search";

const list = (total: number, size = Math.min(total, 1)): CustomerList => ({
  total,
  timeZone: "UTC",
  customers: Array.from({ length: size }, (_, index) => ({
    id: String(index),
    name: "Ana",
    phone: "11900000001",
    orders: 0,
    spentCents: 0,
    lastOrderAt: null,
  })),
});

const load = vi.fn();
const onLost = vi.fn();
const start = () => createCustomerSearch({ initial: list(45), load, onLost });
const asked = () => load.mock.calls.map(([query]) => query);
/** Uma resposta que só chega quando o teste manda. */
function later() {
  let resolve!: (value: CustomerList) => void;
  const promise = new Promise<CustomerList>((done) => (resolve = done));
  return { promise, resolve };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.resetAllMocks();
  load.mockResolvedValue(list(1));
});
afterEach(() => vi.useRealTimers());

test("espera a digitação parar, apara e volta à página 1", async () => {
  const search = start();
  search.goTo(2);
  await vi.runAllTimersAsync();
  load.mockClear();

  search.type("A");
  await vi.advanceTimersByTimeAsync(200);
  search.type(" An ");
  expect(search.get().status).toBe("loading");
  await vi.advanceTimersByTimeAsync(299);
  expect(load).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);

  expect(asked()).toEqual([{ search: "An", page: 1 }]);
  expect(search.get()).toMatchObject({ status: "idle", list: { total: 1 } });
});

test("Enter busca na hora, sem repetir depois", async () => {
  const search = start();
  search.type("Ana");
  search.submit("Ana");
  await vi.runAllTimersAsync();

  expect(asked()).toEqual([{ search: "Ana", page: 1 }]);
});

test("voltar ao que já está na tela não busca de novo", async () => {
  const search = start();
  search.type("A");
  search.type("");
  await vi.runAllTimersAsync();

  expect(load).not.toHaveBeenCalled();
  expect(search.get().status).toBe("idle");
});

test("resposta velha nunca cobre a nova, e a busca anterior é cancelada", async () => {
  const old = later();
  load.mockReturnValueOnce(old.promise).mockResolvedValueOnce(list(2));
  const search = start();
  search.submit("a");
  search.submit("an");
  await vi.runAllTimersAsync();
  old.resolve(list(9));
  await vi.runAllTimersAsync();

  expect(load.mock.calls[0][1].aborted).toBe(true);
  expect(search.get().list.total).toBe(2);
});

test("a falha guarda o que se queria, e tentar de novo repete", async () => {
  load.mockRejectedValueOnce(new Error("503"));
  const search = start();
  search.submit("Ana");
  await vi.runAllTimersAsync();
  expect(search.get().status).toBe("failed");

  search.retry();
  await vi.runAllTimersAsync();
  expect(asked()[1]).toEqual({ search: "Ana", page: 1 });
  expect(search.get().status).toBe("idle");
});

test("pedido que não volta vira falha", async () => {
  load.mockImplementation(
    (_query, signal: AbortSignal) =>
      new Promise((_, reject) =>
        signal.addEventListener("abort", () => reject(new Error("abortado"))),
      ),
  );
  const search = start();
  search.submit("Ana");
  await vi.advanceTimersByTimeAsync(12_000);

  expect(search.get().status).toBe("failed");
});

test("sessão perdida avisa quem chamou", async () => {
  load.mockRejectedValue(new SessionLostError());
  start().submit("Ana");
  await vi.runAllTimersAsync();

  expect(onLost).toHaveBeenCalledOnce();
});

test("página que deixou de existir vai para a última", async () => {
  load.mockResolvedValueOnce(list(21, 0)).mockResolvedValueOnce(list(21, 1));
  const search = start();
  search.goTo(3);
  await vi.runAllTimersAsync();

  expect(asked().map(({ page }) => page)).toEqual([3, 2]);
  expect(search.get().shown.page).toBe(2);
});

test("ao sair da tela cancela; ao voltar, relê", async () => {
  const search = start();
  search.resume();
  expect(load).not.toHaveBeenCalled();

  search.type("Ana");
  search.pause();
  await vi.runAllTimersAsync();
  expect(load).not.toHaveBeenCalled();

  search.resume();
  await vi.runAllTimersAsync();
  expect(asked()).toEqual([{ search: "Ana", page: 1 }]);
});
