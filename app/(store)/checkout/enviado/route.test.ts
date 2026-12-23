import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { POST } from "./route";

const fake = vi.hoisted(() => ({ findOrder: vi.fn(), readOrder: vi.fn() }));

vi.mock("@/services/orders", () => ({ findOrder: fake.findOrder }));
vi.mock("@/app/(store)/pedido/[id]/read-order", () => ({
  readOrder: fake.readOrder,
}));

const key = "00000000-0000-4000-8000-000000000001";
const ask = (body: string) =>
  POST(new Request("http://loja", { method: "POST", body }));

beforeEach(() => {
  fake.findOrder.mockReset();
  fake.readOrder.mockReset();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

test("o envio que virou pedido volta com o que ele levou, fora do cache", async () => {
  fake.findOrder.mockResolvedValue("t");
  fake.readOrder.mockResolvedValue({ number: 1, items: ["item"] });

  const response = await ask(JSON.stringify({ key }));

  expect(fake.findOrder).toHaveBeenCalledWith(key);
  expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  expect(await response.json()).toEqual({ token: "t", items: ["item"] });
});

test("sem pedido é 404", async () => {
  fake.findOrder.mockResolvedValue(null);

  expect((await ask(JSON.stringify({ key }))).status).toBe(404);
});

test.each(["", "nada", "null", "{}", '{"key":"1"}'])(
  "corpo errado (%j) não chega ao banco",
  async (body) => {
    expect((await ask(body)).status).toBe(400);
    expect(fake.findOrder).not.toHaveBeenCalled();
  },
);

test("banco fora do ar é 503", async () => {
  fake.findOrder.mockRejectedValue(new Error("fora"));

  expect((await ask(JSON.stringify({ key }))).status).toBe(503);
});
