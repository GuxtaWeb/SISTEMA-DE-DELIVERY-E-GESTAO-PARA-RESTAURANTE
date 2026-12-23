import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { placeOrder } from "./actions";

const fake = vi.hoisted(() => ({
  canProceed: vi.fn(),
  createOrder: vi.fn(),
  readOrder: vi.fn(),
  updateTag: vi.fn(),
}));

vi.mock("next/cache", () => ({ updateTag: fake.updateTag }));

vi.mock("@/services/rate-limit", () => ({ canProceed: fake.canProceed }));
vi.mock("@/app/(store)/pedido/[id]/read-order", () => ({
  readOrder: fake.readOrder,
}));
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
    scheduledFor: null,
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
  ["closed", 1],
  ["schedule", 1],
  ["payment", 0],
])("recusa %s relê os horários da loja: %i", async (reason, times) => {
  fake.updateTag.mockReset();
  fake.createOrder.mockResolvedValue({ result: "refused", reason });

  await placeOrder(order);
  expect(fake.updateTag).toHaveBeenCalledTimes(times);
});

test("pedido que já existia volta com o que ele levou, se der para ler", async () => {
  const existing = { result: "existing", token: "t" };
  fake.createOrder.mockResolvedValue(existing);
  fake.readOrder.mockResolvedValueOnce({ number: 1, items: ["item"] });

  expect(await placeOrder(order)).toEqual({ ...existing, items: ["item"] });

  fake.readOrder.mockRejectedValueOnce(new Error("fora do ar"));
  expect(await placeOrder(order)).toEqual(existing);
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
