import { beforeEach, expect, test, vi } from "vitest";
import { changeOrderPayment, changeOrderStatus } from "./actions";

const fake = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  setOrderStatus: vi.fn(),
  setPaymentStatus: vi.fn(),
}));

vi.mock("@/services/auth", () => ({ requireAdmin: fake.requireAdmin }));
vi.mock("@/services/order-status", () => ({
  setOrderStatus: fake.setOrderStatus,
  setPaymentStatus: fake.setPaymentStatus,
}));

const id = "00000000-0000-4000-8000-000000000001";

beforeEach(() => vi.resetAllMocks());

test("mudanças válidas vão ao banco e voltam como ele respondeu", async () => {
  fake.setOrderStatus.mockResolvedValue({ result: "stale", status: "out" });
  fake.setPaymentStatus.mockResolvedValue({ result: "ok", status: "paid" });

  expect(await changeOrderStatus(id, "pending", "confirmed")).toEqual({
    result: "stale",
    status: "out",
  });
  expect(await changeOrderPayment(id, "paid")).toEqual({
    result: "ok",
    status: "paid",
  });
  expect(fake.setOrderStatus).toHaveBeenCalledWith(id, "pending", "confirmed");
  expect(fake.setPaymentStatus).toHaveBeenCalledWith(id, "paid");
});

test("quem não é administrador não chega ao banco, nem com entrada ruim", async () => {
  fake.requireAdmin.mockRejectedValue(new Error("redirect /admin/login"));

  await expect(changeOrderStatus("x", "pending", "pending")).rejects.toThrow(
    "redirect",
  );
  await expect(changeOrderPayment(id, "paid")).rejects.toThrow("redirect");
  expect(fake.setOrderStatus).not.toHaveBeenCalled();
  expect(fake.setPaymentStatus).not.toHaveBeenCalled();
});

test.each([
  ["id", "1", "pending", "confirmed"],
  ["origem", id, "novo", "confirmed"],
  ["destino", id, "pending", null],
  ["sem mudança", id, "pending", "pending"],
])("%s fora do formato é erro genérico", async (_name, order, from, to) => {
  await expect(
    changeOrderStatus(order, from as never, to as never),
  ).rejects.toThrow(/^Entrada inválida\.$/);
  expect(fake.setOrderStatus).not.toHaveBeenCalled();
});

test("pagamento fora do formato também", async () => {
  await expect(changeOrderPayment(id, "talvez" as never)).rejects.toThrow(
    /^Entrada inválida\.$/,
  );
  expect(fake.setPaymentStatus).not.toHaveBeenCalled();
});
