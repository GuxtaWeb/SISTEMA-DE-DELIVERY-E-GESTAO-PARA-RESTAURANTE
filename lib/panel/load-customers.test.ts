import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { SessionLostError } from "@/lib/orders/feed";
import { loadCustomers } from "./load-customers";

const fetch = vi.fn();
const signal = new AbortController().signal;

beforeEach(() => {
  fetch.mockReset();
  vi.stubGlobal("fetch", fetch);
});
afterEach(() => vi.unstubAllGlobals());

test("a busca vai no corpo, nunca no endereço", async () => {
  fetch.mockResolvedValue(Response.json({ total: 0 }));

  expect(await loadCustomers({ search: "Ana", page: 2 }, signal)).toEqual({
    total: 0,
  });
  expect(fetch).toHaveBeenCalledWith("/admin/clientes/lista", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: '{"busca":"Ana","pagina":2}',
    cache: "no-store",
    redirect: "manual",
    signal,
  });
});

test("desvio é sessão ou papel perdido", async () => {
  fetch.mockResolvedValue({ type: "opaqueredirect", ok: false, status: 0 });

  await expect(
    loadCustomers({ search: "", page: 1 }, signal),
  ).rejects.toBeInstanceOf(SessionLostError);
});

test("503 é falha comum", async () => {
  fetch.mockResolvedValue(new Response(null, { status: 503 }));
  const error = await loadCustomers({ search: "", page: 1 }, signal).catch(
    (error) => error,
  );

  expect(error).not.toBeInstanceOf(SessionLostError);
  expect(error.message).toContain("503");
});
