import { afterEach, expect, test, vi } from "vitest";
import {
  dismiss,
  forgetOrders,
  readSeenUpTo,
  receive,
  saveSeenUpTo,
  watch,
} from "./arrivals";
import { orderWith } from "./fixtures";

const first = orderWith({ id: "a" });

test("o que já estava ao abrir não é novo", () => {
  expect(watch([first]).fresh).toEqual([]);
});

test("ao abrir, é novo o que aguarda acima do último número visto", () => {
  const orders = [
    orderWith({ id: "a", number: 10 }),
    orderWith({ id: "b", number: 11 }),
    orderWith({ id: "c", number: 12, status: "confirmed" }),
  ];
  const state = watch(orders, 10);

  expect(state.fresh).toEqual(["b"]);
  expect(state.batch).toEqual([orders[1]]);
  expect(watch(orders, null).fresh).toEqual([]);
  expect(watch(orders, 12).fresh).toEqual([]);
});

afterEach(() => vi.unstubAllGlobals());

test("guarda o maior número da última lista; lista vazia não muda", () => {
  const values = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
  });
  expect(readSeenUpTo()).toBeNull();
  // Quem abriu sem nenhum pedido também é avisado do primeiro.
  saveSeenUpTo([]);
  expect(readSeenUpTo()).toBe(0);

  saveSeenUpTo([orderWith({ number: 12 }), orderWith({ number: 9 })]);
  saveSeenUpTo([]);
  expect(readSeenUpTo()).toBe(12);
  saveSeenUpTo([orderWith({ number: 3 })]);
  expect(readSeenUpTo()).toBe(3);
});

test("armazenamento indisponível não quebra", () => {
  vi.stubGlobal("localStorage", undefined);

  expect(() => saveSeenUpTo([orderWith()])).not.toThrow();
  expect(readSeenUpTo()).toBeNull();
});

test("só pedido desconhecido e aguardando é novo, uma vez", () => {
  const second = orderWith({ id: "b" });
  const confirmed = orderWith({ id: "c", status: "confirmed" });
  const after = receive(watch([first]), [first, second, confirmed]);

  expect(after.fresh).toEqual(["b"]);
  expect(after.batch).toEqual([second]);

  const again = receive(after, [{ ...first }, second]);
  expect(again.batch).toEqual([]);
  expect(again.fresh).toEqual(["b"]);
});

test("voltar a aguardar não é chegar de novo", () => {
  const confirmed = orderWith({ status: "confirmed" });
  expect(receive(watch([confirmed]), [orderWith()]).batch).toEqual([]);
});

test("visto ou dispensado sai da faixa", () => {
  const state = receive(watch([]), [first, orderWith({ id: "b" })]);

  expect(dismiss(state, ["a"]).fresh).toEqual(["b"]);
  expect(dismiss(state).fresh).toEqual([]);
});

test("sem os pedidos na memória, o que já foi visto continua visto", () => {
  const first = orderWith();
  const forgotten = forgetOrders(watch([first]));

  expect([forgotten.orders, forgotten.batch]).toEqual([[], []]);
  const later = orderWith({ id: "novo", number: 143 });
  expect(receive(forgotten, [first, later]).batch).toEqual([later]);
});
