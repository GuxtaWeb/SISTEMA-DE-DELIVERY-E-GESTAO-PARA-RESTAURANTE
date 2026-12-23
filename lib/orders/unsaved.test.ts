import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { orderWith } from "./fixtures";
import { unsavedStore, unsavedText, type Unsaved } from "./unsaved";

const entry: Unsaved = { id: "a", number: 142, kind: "status", to: "confirmed" };
const values = new Map<string, string>();

beforeEach(() => {
  values.clear();
  vi.stubGlobal("sessionStorage", {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
  });
});
afterEach(() => vi.unstubAllGlobals());

test("guarda, um por pedido, e apaga", () => {
  unsavedStore.keep(entry);
  unsavedStore.keep({ id: "b", number: 143, kind: "payment", to: "paid" });
  unsavedStore.keep({ ...entry, to: "preparing" });

  expect(unsavedStore.read().map(({ id, to }) => [id, to])).toEqual([
    ["b", "paid"],
    ["a", "preparing"],
  ]);
  unsavedStore.forget("b");
  expect(unsavedStore.read()).toEqual([{ ...entry, to: "preparing" }]);
});

test.each(["{", '{"id":"a"}', '[null,{"id":1},{"id":"a","number":1,"kind":"status","to":"x"}]'])(
  "valor estranho (%s) não quebra",
  (value) => {
    values.set("pedidos:sem-resposta", value);
    expect(unsavedStore.read()).toEqual([]);
  },
);

test("sem armazenamento, não quebra", () => {
  vi.stubGlobal("sessionStorage", undefined);

  expect(() => unsavedStore.keep(entry)).not.toThrow();
  expect(() => unsavedStore.forget("a")).not.toThrow();
  expect(unsavedStore.read()).toEqual([]);
});

test("o aviso diz o destino e onde o pedido está", () => {
  expect(unsavedText(entry, orderWith())).toBe(
    "Não deu para confirmar a mudança para Confirmado. Agora está em: Aguardando confirmação.",
  );
  expect(
    unsavedText({ ...entry, kind: "payment", to: "paid" }, orderWith()),
  ).toBe(
    "Não deu para confirmar a mudança do pagamento para pago. Agora está: a receber.",
  );
});

test("vale sem o pedido na lista, e some se ele já chegou", () => {
  expect(unsavedText(entry, undefined)).toBe(
    "Não deu para confirmar a mudança para Confirmado.",
  );
  expect(unsavedText(entry, orderWith({ status: "confirmed" }))).toBeNull();
});
