import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { SessionLostError } from "./feed";
import { loadOrders } from "./load";

const fetch = vi.fn();
const signal = new AbortController().signal;

const at = (search: string, pathname = "/admin/pedidos") => ({
  pathname,
  search,
});

beforeEach(() => {
  fetch.mockReset();
  vi.stubGlobal("fetch", fetch);
});
afterEach(() => vi.unstubAllGlobals());

test("pede o dia e o pedido aberto, sem cache e sem seguir desvio", async () => {
  fetch.mockResolvedValue(Response.json({ orders: [] }));

  expect(await loadOrders("2026-12-22", at("?pedido=7&x=1"), signal)).toEqual({
    orders: [],
  });
  expect(fetch).toHaveBeenCalledWith(
    "/admin/pedidos/lista?dia=2026-12-22&pedido=7",
    { cache: "no-store", redirect: "manual", signal },
  );
});

test("fora de Pedidos, o endereço não escolhe pedido", async () => {
  fetch.mockResolvedValue(Response.json({ orders: [] }));
  await loadOrders(null, at("?pedido=7", "/admin/cardapio"), signal);

  expect(fetch.mock.calls[0][0]).toBe("/admin/pedidos/lista?");
});

test("desvio é sessão ou papel perdido", async () => {
  fetch.mockResolvedValue({ type: "opaqueredirect", ok: false, status: 0 });

  await expect(loadOrders(null, at(""), signal)).rejects.toBeInstanceOf(
    SessionLostError,
  );
});

test("503 é falha comum", async () => {
  fetch.mockResolvedValue(new Response(null, { status: 503 }));
  const error = await loadOrders(null, at(""), signal).catch((error) => error);

  expect(error).not.toBeInstanceOf(SessionLostError);
  expect(error.message).toContain("503");
});
