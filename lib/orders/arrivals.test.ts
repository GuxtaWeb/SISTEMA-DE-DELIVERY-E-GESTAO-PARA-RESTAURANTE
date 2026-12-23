import { expect, test } from "vitest";
import { dismiss, receive, watch } from "./arrivals";
import { orderWith } from "./fixtures";

const first = orderWith({ id: "a" });

test("o que já estava ao abrir não é novo", () => {
  expect(watch([first]).fresh).toEqual([]);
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
