import { NextRequest } from "next/server";
import { beforeEach, expect, test, vi } from "vitest";
import { GET } from "./route";

const fake = vi.hoisted(() => ({ requireAdmin: vi.fn(), read: vi.fn() }));

vi.mock("@/services/auth", () => ({ requireAdmin: fake.requireAdmin }));
vi.mock("@/services/panel-orders", () => ({ readPanelOrders: fake.read }));

const get = (query = "") =>
  GET(new NextRequest(`https://loja.exemplo/admin/pedidos/lista${query}`));
const answer = {
  orders: [],
  timeZone: "UTC",
  day: "a",
  today: "a",
  operation: { mode: "open", shifts: [], timeZone: "UTC", scheduleDays: null },
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  fake.read.mockResolvedValue(answer);
});

test("devolve a leitura, sem guardar em cache", async () => {
  const response = await get("?dia=2026-12-22&pedido=7");

  expect(await response.json()).toEqual(answer);
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  expect(fake.read).toHaveBeenCalledWith({ day: "2026-12-22", keep: 7 });
});

test.each([
  "",
  "?dia=ontem&pedido=abc",
  "?dia=2026-02-30&pedido=0",
  "?dia=0000-01-01&pedido=99999999999",
  "?pedido=1.5",
])("o que vem torto (%j) é ignorado", async (query) => {
  await get(query);

  expect(fake.read).toHaveBeenCalledWith({ day: undefined, keep: undefined });
});

test("falha é 503 sem detalhe, e o registro só tem o código", async () => {
  fake.read.mockRejectedValue(
    Object.assign(new Error("Pessoa de prova"), { code: "57014" }),
  );
  const response = await get();

  expect(response.status).toBe(503);
  expect(await response.text()).toBe("");
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  expect(JSON.stringify(vi.mocked(console.error).mock.calls)).toContain("57014");
  expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain(
    "Pessoa",
  );
});

test("sem administrador nada é lido, e o desvio segue", async () => {
  const redirect = Object.assign(new Error("NEXT_REDIRECT"), {
    digest: "NEXT_REDIRECT;replace;/admin/login;307;",
  });
  fake.requireAdmin.mockRejectedValue(redirect);

  await expect(get()).rejects.toBe(redirect);
  expect(fake.read).not.toHaveBeenCalled();
});
