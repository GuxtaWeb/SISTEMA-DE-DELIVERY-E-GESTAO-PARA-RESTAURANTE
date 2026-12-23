import { describe, expect, test } from "vitest";
import { createAttempt, type AttemptStorage } from "./attempt";

/** O aparelho, em memória. */
function device(stored: string | null = null) {
  const storage: AttemptStorage = {
    read: () => stored,
    write: (key) => {
      stored = key;
    },
    remove: () => {
      stored = null;
    },
  };
  return storage;
}

const UUID_V4 =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe("a chave do pedido", () => {
  test("nasce como UUID aleatório da versão 4", () => {
    const keys = Array.from({ length: 50 }, () =>
      createAttempt(device()).getKey(),
    );

    expect(new Set(keys).size).toBe(50);
    for (const key of keys) expect(key).toMatch(UUID_V4);
  });

  test("sobrevive a recarregar, e duas abas dividem a mesma", () => {
    const storage = device();
    const key = createAttempt(storage).getKey();

    expect(createAttempt(storage).getKey()).toBe(key);
  });

  test.each(["nada", "", '{"key":"1"}'])(
    "malformada (%j) é trocada",
    (stored) => {
      const storage = device(stored);
      const key = createAttempt(storage).getKey();

      expect(key).toMatch(UUID_V4);
      expect(createAttempt(storage).getKey()).toBe(key);
    },
  );

  test("pedido gravado apaga a chave, e só uma aba encerra", () => {
    const storage = device();
    const [first, second] = [createAttempt(storage), createAttempt(storage)];
    const key = first.getKey();

    expect(first.close(key)).toBe(true);
    expect(second.close(key)).toBe(false);
    expect(second.getKey()).not.toBe(key);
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
    const attempt = createAttempt(storage);
    const key = attempt.getKey();

    expect(attempt.getKey()).toBe(key);
    expect(attempt.close(key)).toBe(true);
    expect(attempt.getKey()).not.toBe(key);
  });
});
