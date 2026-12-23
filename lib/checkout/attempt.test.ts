import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { createAttempt, type AttemptStorage } from "./attempt";

const HOUR = 3_600_000;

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

describe("a chave de um envio sem resposta vence", () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: Date.parse("2026-12-23T15:00:00Z") });
  });
  afterEach(() => {
    vi.useRealTimers();
  });
  const wait = (hours: number) => vi.setSystemTime(Date.now() + hours * HOUR);

  test("logo depois da falha é a mesma, para não duplicar; horas depois, é outra", () => {
    const storage = device();
    const attempt = createAttempt(storage);
    const key = attempt.getKey();
    expect(attempt.keyToSend(null)).toBe(key);

    wait(3.9);
    expect(attempt.getKey()).toBe(key);
    expect(createAttempt(storage).getKey()).toBe(key);
    wait(0.2);
    expect(createAttempt(storage).getKey()).not.toBe(key);
    expect(attempt.getKey()).not.toBe(key);
  });

  test("só a enviada, e dentro do prazo, pode ter virado pedido", () => {
    const attempt = createAttempt(device());
    expect(attempt.sentKey()).toBeNull();
    const key = attempt.getKey();
    expect(attempt.sentKey()).toBeNull();

    attempt.keyToSend(null);
    expect(attempt.sentKey()).toBe(key);
    wait(5);
    expect(attempt.sentKey()).toBeNull();

    attempt.close(attempt.keyToSend(null));
    expect(attempt.sentKey()).toBeNull();
  });

  test("tentar de novo recomeça o prazo", () => {
    const attempt = createAttempt(device());
    const key = attempt.getKey();
    attempt.keyToSend(null);
    wait(3);
    attempt.keyToSend(null);
    wait(3);

    expect(attempt.getKey()).toBe(key);
  });

  test("com horário marcado, o prazo conta dele, mesmo que outro envio seja para agora", () => {
    const attempt = createAttempt(device());
    const key = attempt.getKey();
    attempt.keyToSend(new Date(Date.now() + 30 * HOUR).toISOString());
    attempt.keyToSend(null);

    wait(33);
    expect(attempt.getKey()).toBe(key);
    wait(2);
    expect(attempt.getKey()).not.toBe(key);
  });

  test("a que nunca foi enviada não vence", () => {
    const attempt = createAttempt(device());
    const key = attempt.getKey();
    wait(1000);

    expect(attempt.getKey()).toBe(key);
  });

  test("a resposta que chega depois do prazo ainda encerra a chave", () => {
    const attempt = createAttempt(device());
    const key = attempt.getKey();
    attempt.keyToSend(null);
    wait(5);

    expect(attempt.close(key)).toBe(true);
  });

  test("com o armazenamento bloqueado, o prazo vale na memória", () => {
    const broken = () => {
      throw new Error("bloqueado");
    };
    const attempt = createAttempt({ read: broken, write: broken, remove: broken });
    const key = attempt.getKey();
    attempt.keyToSend(null);

    wait(3);
    expect(attempt.getKey()).toBe(key);
    wait(2);
    expect(attempt.getKey()).not.toBe(key);
  });
});
