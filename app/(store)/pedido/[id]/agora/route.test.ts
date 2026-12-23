import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { GET } from "./route";

const fake = vi.hoisted(() => ({ readOrder: vi.fn() }));

vi.mock("../read-order", () => ({ readOrder: fake.readOrder }));

const token = "00000000-0000-4000-8000-000000000001";
const get = () =>
  GET(new Request("http://loja"), {
    params: Promise.resolve({ id: token }),
  });

beforeEach(() => {
  fake.readOrder.mockReset();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

test("o pedido em JSON, fora de qualquer cache", async () => {
  fake.readOrder.mockResolvedValue({ number: 142 });

  const response = await get();

  expect(response.status).toBe(200);
  expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  expect(await response.json()).toEqual({ number: 142 });
  expect(fake.readOrder).toHaveBeenCalledWith(token);
});

test("o que não existe é 404", async () => {
  fake.readOrder.mockResolvedValue(null);

  expect((await get()).status).toBe(404);
});

test("banco com falha é 503 sem corpo, e o registro não leva o código", async () => {
  fake.readOrder.mockRejectedValue(new Error("Não deu para ler o pedido (X)."));

  const response = await get();

  expect(response.status).toBe(503);
  expect(await response.text()).toBe("");
  expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain(
    token,
  );
});
