import { describe, expect, test, vi } from "vitest";
import type { CartItem } from "@/types/cart";
import { addItem } from "./cart";
import { serializeCart } from "./cart-storage";
import { createCartStore, type CartStorage } from "./cart-store";

const burger: CartItem = {
  productId: "x-tacho",
  options: [],
  note: "",
  quantity: 1,
};

/** O aparelho, em memória. */
function device(stored: string | null = null) {
  const storage: CartStorage & { stored: string | null } = {
    stored,
    read: () => storage.stored,
    write: (text) => {
      storage.stored = text;
    },
  };
  return storage;
}

describe("createCartStore", () => {
  test("recupera o carrinho guardado no aparelho", () => {
    const store = createCartStore(device(serializeCart([burger])));
    expect(store.get()).toEqual([burger]);
  });

  test("guarda cada mudança, para sobreviver a recarregar a página", () => {
    const storage = device();
    createCartStore(storage).update((cart) => addItem(cart, burger));
    expect(createCartStore(storage).get()).toEqual([burger]);
  });

  test("avisa quem está ouvindo, e só enquanto ouve", () => {
    const store = createCartStore(device());
    const listener = vi.fn();
    const stop = store.subscribe(listener);

    store.update((cart) => addItem(cart, burger));
    stop();
    store.update((cart) => addItem(cart, burger));

    expect(listener).toHaveBeenCalledTimes(1);
  });

  test("não avisa quando nada mudou", () => {
    const store = createCartStore(device());
    const listener = vi.fn();
    store.subscribe(listener);
    store.update((cart) => cart);
    expect(listener).not.toHaveBeenCalled();
  });

  test("devolve o mesmo objeto enquanto nada muda", () => {
    // O React compara por identidade: um objeto novo a cada leitura seria um laço.
    const store = createCartStore(device(serializeCart([burger])));
    expect(store.get()).toBe(store.get());
  });

  test("relê o aparelho quando outra aba mexe no carrinho", () => {
    const storage = device();
    const store = createCartStore(storage);
    const listener = vi.fn();
    store.subscribe(listener);
    expect(store.get()).toEqual([]);

    storage.stored = serializeCart([burger]);
    store.reload();

    expect(store.get()).toEqual([burger]);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  test("continua funcionando com o armazenamento bloqueado", () => {
    const blocked: CartStorage = {
      read: () => {
        throw new Error("bloqueado");
      },
      write: () => {
        throw new Error("bloqueado");
      },
    };
    const store = createCartStore(blocked);
    store.update((cart) => addItem(cart, burger));
    expect(store.get()).toEqual([burger]);
  });

  test("sync relê o aparelho e diz se mudou", () => {
    const storage = device(serializeCart([burger]));
    const store = createCartStore(storage);
    const before = store.get();

    expect(store.sync()).toBe(false);
    expect(store.get()).toBe(before);

    storage.stored = null;
    expect(store.sync()).toBe(true);
    expect(store.get()).toEqual([]);
  });

  test("sync não apaga o que o aparelho não conseguiu guardar", () => {
    const storage = device();
    storage.write = () => {
      throw new Error("sem espaço");
    };
    const store = createCartStore(storage);
    store.update((cart) => addItem(cart, burger));

    expect(store.sync()).toBe(false);
    expect(store.get()).toEqual([burger]);
  });

  test("sync com a leitura bloqueada vale a memória", () => {
    const storage = device();
    const store = createCartStore(storage);
    store.update((cart) => addItem(cart, burger));
    storage.read = () => {
      throw new Error("bloqueado");
    };

    expect(store.sync()).toBe(false);
    expect(store.get()).toEqual([burger]);
  });
});
