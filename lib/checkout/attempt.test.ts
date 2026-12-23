import { describe, expect, test } from "vitest";
import type { CartItem } from "@/types/cart";
import { createAttempt, type AttemptStorage } from "./attempt";

const item = (productId: string): CartItem => ({
  productId,
  options: [],
  note: "",
  quantity: 1,
});
const a = [item("a")];
const b = [item("a"), item("b")];

/** O aparelho, em memória. */
function device(stored: string | null = null) {
  const storage: AttemptStorage & { stored: string | null } = {
    stored,
    read: () => storage.stored,
    write: (text) => {
      storage.stored = text;
    },
    remove: () => {
      storage.stored = null;
    },
  };
  return storage;
}

let made = 0;
const newKey = () =>
  `00000000-0000-4000-8000-${String(++made).padStart(12, "0")}`;
const tab = (storage: AttemptStorage) => createAttempt(storage, newKey);

describe("a chave do pedido", () => {
  test("sobrevive a recarregar, e duas abas dividem a mesma", () => {
    const storage = device();
    const key = tab(storage).open();

    expect(tab(storage).open()).toBe(key);
    expect(tab(storage).start(a).key).toBe(key);
  });

  test("nasce como UUID aleatório da versão 4", () => {
    const keys = Array.from({ length: 50 }, () => createAttempt(device()).open());

    expect(new Set(keys).size).toBe(50);
    for (const key of keys) {
      expect(key).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
      );
    }
  });

  test.each(["nada", "null", '{"key":"1","sent":[]}', '{"key":5}'])(
    "malformada (%s) é trocada",
    (stored) => {
      const storage = device(stored);

      const key = tab(storage).open();

      expect(key).toMatch(/^00000000-/);
      expect(tab(storage).open()).toBe(key);
    },
  );

  test("guarda os envios sem resposta, sem repetir igual", () => {
    const attempt = tab(device());

    expect(attempt.start(a).unanswered).toEqual([]);
    expect(attempt.start(a).unanswered).toEqual([a]);
    expect(attempt.start(b).unanswered).toEqual([a]);
    expect(attempt.start(b).unanswered).toEqual([a, b]);
  });

  test("resposta sem pedido esvazia os envios e mantém a chave", () => {
    const attempt = tab(device());
    const { key } = attempt.start(a);

    attempt.settle();

    expect(attempt.start(b)).toEqual({ key, unanswered: [] });
  });

  test("pedido gravado apaga a chave, e só uma aba encerra", () => {
    const storage = device();
    const first = tab(storage);
    const second = tab(storage);
    const { key } = first.start(a);

    expect(first.close(key)).toBe(true);
    expect(second.close(key)).toBe(false);
    expect(second.open()).not.toBe(key);
    expect(first.close(key)).toBe(false);
  });

  test.each([
    ["bloqueado", ["read", "write", "remove"]],
    ["sem espaço", ["write"]],
  ] as const)("com o armazenamento %s, vale a memória", (_, broken) => {
    const storage = device();
    for (const method of broken) {
      storage[method] = () => {
        throw new Error("bloqueado");
      };
    }
    const attempt = tab(storage);
    const key = attempt.open();

    expect(attempt.start(a)).toEqual({ key, unanswered: [] });
    expect(attempt.start(b)).toEqual({ key, unanswered: [a] });
    expect(attempt.close(key)).toBe(true);
    expect(attempt.open()).not.toBe(key);
  });
});
