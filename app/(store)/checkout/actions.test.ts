import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { placeOrder } from "./actions";

const fake = vi.hoisted(() => ({ canProceed: vi.fn(), createOrder: vi.fn() }));

vi.mock("@/services/rate-limit", () => ({ canProceed: fake.canProceed }));
vi.mock("@/services/orders", () => ({ createOrder: fake.createOrder }));

const id = "00000000-0000-4000-8000-000000000001";
const order = {
  key: id,
  seenTotalCents: 3500,
  details: {
    name: "Ana",
    phone: "11912345678",
    address: null,
    payment: "pix",
    changeForCents: null,
  },
  items: [{ productId: id, quantity: 1, note: "", options: [] }],
};

beforeEach(() => {
  fake.canProceed.mockReset().mockResolvedValue(true);
  fake.createOrder.mockReset().mockResolvedValue({ result: "created" });
});

afterEach(() => {
  vi.useRealTimers();
});

test.each([null, undefined, "pedido", {}, { ...order, items: [] }])(
  "formato errado (%j) não conta tentativa nem grava",
  async (input) => {
    expect(await placeOrder(input)).toEqual({ result: "invalid" });
    expect(fake.canProceed).not.toHaveBeenCalled();
    expect(fake.createOrder).not.toHaveBeenCalled();
  },
);

test("conta a tentativa e grava o que foi conferido", async () => {
  expect(await placeOrder({ ...order, totalCents: 1 })).toEqual({
    result: "created",
  });
  expect(fake.canProceed).toHaveBeenCalledWith("pedido", {
    maxHits: 20,
    windowSeconds: 900,
  });
  expect(fake.createOrder).toHaveBeenCalledWith(order);
});

test.each([
  [false, "limited"],
  [null, "unavailable"],
])("contagem %s não grava", async (allowed, result) => {
  fake.canProceed.mockResolvedValue(allowed);

  expect(await placeOrder(order)).toEqual({ result });
  expect(fake.createOrder).not.toHaveBeenCalled();
});

test("contagem que não responde tem prazo", async () => {
  vi.useFakeTimers();
  fake.canProceed.mockReturnValue(new Promise(() => {}));

  const answer = placeOrder(order);
  await vi.advanceTimersByTimeAsync(10_000);

  expect(await answer).toEqual({ result: "unavailable" });
  expect(fake.createOrder).not.toHaveBeenCalled();
});
