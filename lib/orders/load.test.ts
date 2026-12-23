import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { SessionLostError } from "./feed";
import { loadOrders } from "./load";

const fetch = vi.fn();
const signal = new AbortController().signal;

beforeEach(() => {
  fetch.mockReset();
  vi.stubGlobal("fetch", fetch);
});
afterEach(() => vi.unstubAllGlobals());

test("pede o dia e o pedido aberto, sem cache e sem seguir desvio", async () => {
  fetch.mockResolvedValue(Response.json({ orders: [] }));

  expect(await loadOrders("2026-12-22", "?pedido=7&x=1", signal)).toEqual({
    orders: [],
  });
  expect(fetch).toHaveBeenCalledWith(
    "/admin/pedidos/lista?dia=2026-12-22&pedido=7",
    { cache: "no-store", redirect: "manual", signal },
  );
});

test("desvio é sessão ou papel perdido", async () => {
  fetch.mockResolvedValue({ type: "opaqueredirect", ok: false, status: 0 });

  await expect(loadOrders(null, "", signal)).rejects.toBeInstanceOf(
    SessionLostError,
  );
});

test("503 é falha comum", async () => {
  fetch.mockResolvedValue(new Response(null, { status: 503 }));
  const error = await loadOrders(null, "", signal).catch((error) => error);

  expect(error).not.toBeInstanceOf(SessionLostError);
  expect(error.message).toContain("503");
});
