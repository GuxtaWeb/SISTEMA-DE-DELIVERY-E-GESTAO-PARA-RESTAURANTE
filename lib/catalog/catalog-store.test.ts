import { describe, expect, test, vi } from "vitest";
import type { Cart, CartItem } from "@/types/cart";
import type { Catalog, Product } from "@/types/catalog";
import { createCatalogStore, needsCheck } from "./catalog-store";

const item = (productId: string): CartItem => ({
  productId,
  options: [],
  note: "",
  quantity: 1,
});

const dish = (id: string, changes: Partial<Product> = {}) =>
  ({ id, isAvailable: true, optionGroups: [], ...changes }) as Product;

const menu = (...ids: string[]): Catalog => ({
  categories: [],
  products: ids.map((id) => dish(id)),
});

const PAGE = "/api/catalogo";
const NOW = "/api/catalogo/agora";

type Request = Parameters<typeof createCatalogStore>[0];

/** O servidor, em memória. Null é erro HTTP. */
function server(page: Catalog | null, now: Catalog | null = page) {
  const answers = { [PAGE]: page, [NOW]: now };
  const request = vi.fn<Request>(async (url) => {
    const catalog = answers[url as keyof typeof answers];
    return catalog
      ? Response.json(catalog)
      : new Response(null, { status: 503 });
  });
  const urls = () => request.mock.calls.map(([url]) => url);
  return { answers, request, urls };
}

async function loaded(api: ReturnType<typeof server>) {
  const store = createCatalogStore(api.request);
  await store.load();
  return store;
}

describe("createCatalogStore", () => {
  test("começa sem cardápio e sem buscar nada", () => {
    const api = server(menu("a"));
    const store = createCatalogStore(api.request);

    expect(store.get()).toEqual({
      status: "idle",
      catalog: null,
      checked: null,
    });
    expect(api.request).not.toHaveBeenCalled();
  });

  test("busca o cardápio uma vez por visita, sem o cache do navegador", async () => {
    const api = server(menu("a"));
    const store = await loaded(api);
    await store.load();

    expect(api.request.mock.calls).toEqual([[PAGE, { cache: "no-cache" }]]);
    expect(store.get()).toEqual({
      status: "ready",
      catalog: menu("a"),
      checked: null,
    });
  });

  test("carrinho com tudo no cardápio não busca nem avisa ninguém", async () => {
    const api = server(menu("a"));
    const store = await loaded(api);
    const listener = vi.fn();
    store.subscribe(listener);

    await store.check([item("a")]);

    expect(api.urls()).toEqual([PAGE]);
    expect(listener).not.toHaveBeenCalled();
  });

  test("prato novo posto por outra aba não é dado como fora", async () => {
    const api = server(menu("a"), menu("a", "novo"));
    const store = await loaded(api);
    const cart = [item("a"), item("novo")];

    await store.check(cart);

    expect(api.request).toHaveBeenLastCalledWith(NOW, { cache: "no-store" });
    const { catalog, checked } = store.get();
    expect(checked).toBe(cart);
    expect(catalog).toEqual(menu("a", "novo"));
    expect(needsCheck(cart, catalog!, checked)).toBe(false);
  });

  test("prato removido só é dado como fora depois da conferência", async () => {
    const api = server(menu("a"));
    const store = await loaded(api);
    const cart = [item("a"), item("saiu")];
    const before = store.get();
    expect(needsCheck(cart, before.catalog!, before.checked)).toBe(true);

    await store.check(cart);
    await store.check(cart);

    const { catalog, checked } = store.get();
    expect(checked).toBe(cart);
    expect(needsCheck(cart, catalog!, checked)).toBe(false);
    expect(api.urls()).toEqual([PAGE, NOW]);
  });

  test("cardápio vazio conferido agora é resposta válida", async () => {
    const api = server(menu("a"), menu());
    const store = await loaded(api);
    const cart = [item("a"), item("b")];

    await store.check(cart);

    expect(store.get()).toEqual({
      status: "ready",
      catalog: menu(),
      checked: cart,
    });
  });

  test("falha na conferência não vira laço, e retry recomeça", async () => {
    const api = server(menu("a"), null);
    const store = await loaded(api);
    const cart = [item("novo")];

    await store.check(cart);
    await store.check(cart);

    expect(store.get()).toEqual({
      status: "failed",
      catalog: null,
      checked: null,
    });
    expect(api.urls()).toEqual([PAGE, NOW]);

    api.answers[NOW] = menu("a", "novo");
    await store.load();
    await store.check(cart);

    expect(api.urls()).toEqual([PAGE, NOW, PAGE, NOW]);
    expect(store.get().checked).toBe(cart);
  });

  test.each<[string, Partial<Product>]>([
    ["esgotado", { isAvailable: false }],
    [
      "com opção que mudou",
      {
        optionGroups: [
          {
            id: "tamanho",
            kind: "size",
            name: "Tamanho",
            minSelect: 1,
            maxSelect: 1,
            options: [],
          },
        ],
      },
    ],
  ])("prato %s é conferido, com o cardápio na tela", async (_, changes) => {
    const old = { categories: [], products: [dish("a", changes)] };
    const api = server(old, menu("a"));
    const store = await loaded(api);
    const cart = [item("a")];

    const pending = store.check(cart);
    expect(store.get()).toMatchObject({ status: "ready", catalog: old });
    await pending;

    expect(store.get()).toEqual({
      status: "ready",
      catalog: menu("a"),
      checked: cart,
    });
  });

  test("prato que segue esgotado é conferido uma vez por carrinho", async () => {
    const soldOut = {
      categories: [],
      products: [dish("a", { isAvailable: false })],
    };
    const api = server(soldOut);
    const store = await loaded(api);
    const cart = [item("a")];

    await store.check(cart);
    await store.check(cart);

    expect(api.urls()).toEqual([PAGE, NOW]);
  });

  test("sem banco, prato esgotado não derruba o carrinho", async () => {
    const soldOut = {
      categories: [],
      products: [dish("a", { isAvailable: false })],
    };
    const api = server(soldOut, null);
    const store = await loaded(api);
    const before = store.get();

    await store.check([item("a")]);

    expect(store.get()).toBe(before);
  });

  test("falha na primeira busca também espera o retry", async () => {
    const api = server(null);
    const store = await loaded(api);
    await store.check([item("a")]);

    expect(store.get().status).toBe("failed");
    expect(api.urls()).toEqual([PAGE]);
  });

  test("carrinho que muda durante a busca é conferido em seguida", async () => {
    const api = server(menu("a"));
    const store = await loaded(api);
    const second: Cart = [item("x"), item("y")];

    const pending = store.check([item("x")]);
    await store.check(second);
    await pending;

    expect(store.get().checked).toBe(second);
    expect(api.urls()).toEqual([PAGE, NOW, NOW]);
  });

  test("falha com prato conhecido não esquece o que chegou depois", async () => {
    const soldOut = {
      categories: [],
      products: [dish("a", { isAvailable: false })],
    };
    const api = server(soldOut, null);
    const store = await loaded(api);

    const pending = store.check([item("a")]);
    await store.check([item("a"), item("novo")]);
    await pending;

    // Sem isto, o carrinho ficaria no esqueleto, sem "Tentar de novo".
    expect(store.get().status).toBe("failed");
    expect(api.urls()).toEqual([PAGE, NOW, NOW]);
  });

  test("chamadas simultâneas não duplicam requisições", async () => {
    const api = server(menu("a"));
    const store = createCatalogStore(api.request);
    const cart = [item("x")];

    await Promise.all([store.load(), store.load()]);
    await Promise.all([store.check(cart), store.check(cart), store.load()]);

    expect(api.urls()).toEqual([PAGE, NOW]);
  });
});

test("refresh troca o cardápio pelo de agora, e a falha não muda nada", async () => {
  const api = server(menu("a"), menu("a", "b"));
  const store = await loaded(api);
  const cart = [item("a")];

  await store.refresh(cart);
  expect(store.get()).toEqual({
    status: "ready",
    catalog: menu("a", "b"),
    checked: cart,
  });

  api.answers[NOW] = null;
  const before = store.get();
  await store.refresh(cart);
  expect(store.get()).toBe(before);
});
