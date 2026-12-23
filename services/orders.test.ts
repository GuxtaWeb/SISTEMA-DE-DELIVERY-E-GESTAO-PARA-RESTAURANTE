// O que o teste do banco não vê: o jsonb montado, a repetição e o que vai no registro.
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { OrderRequest } from "@/types/checkout";
import { createOrder, findOrder } from "./orders";

const fake = vi.hoisted(() => ({ rpc: vi.fn(), answer: vi.fn() }));

vi.mock("@/lib/supabase/env", () => ({ getSupabaseEnv: () => ({ url: "" }) }));
vi.mock("@/lib/supabase/secret", () => ({
  createSecretClient: () => ({
    rpc: (...args: unknown[]) => {
      fake.rpc(...args);
      return { abortSignal: () => fake.answer() };
    },
  }),
}));

const order: OrderRequest = {
  key: "chave",
  seenTotalCents: 3500,
  details: {
    name: "Ana Souza",
    phone: "11912345678",
    address: null,
    payment: "cash",
    changeForCents: null,
    scheduledFor: null,
  },
  items: [
    {
      productId: "prato",
      quantity: 2,
      note: "",
      options: [{ optionId: "extra", quantity: 1 }],
    },
  ],
};

const ok = (data: object) => ({ data, error: null });
const failed = (code: string) => ({
  data: null,
  error: { code, message: "11912345678 Ana", details: "Rua das Flores" },
});

beforeEach(() => {
  fake.rpc.mockReset();
  fake.answer.mockReset();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

test("monta o pedido do contrato", async () => {
  fake.answer.mockResolvedValue(ok({ result: "created", public_token: "t" }));

  expect(await createOrder(order)).toEqual({ result: "created", token: "t" });
  expect(fake.rpc).toHaveBeenCalledWith("create_order", {
    request: {
      key: "chave",
      seen_total_cents: 3500,
      name: "Ana Souza",
      phone: "11912345678",
      fulfillment: "pickup",
      address: null,
      payment: "cash",
      items: [
        {
          product_id: "prato",
          quantity: 2,
          note: "",
          options: [{ option_id: "extra", quantity: 1 }],
        },
      ],
    },
  });
});

test("entrega com troco", async () => {
  fake.answer.mockResolvedValue(ok({ result: "existing", public_token: "t" }));
  const address = {
    cep: "12345100",
    street: "Rua",
    number: "1",
    neighborhood: "Centro",
    complement: "",
    reference: "",
  };

  await createOrder({
    ...order,
    details: { ...order.details, address, changeForCents: 5000 },
  });

  expect(fake.rpc.mock.lastCall?.[1].request).toMatchObject({
    fulfillment: "delivery",
    address,
    change_for_cents: 5000,
  });
});

test("o horário marcado vai só quando há um", async () => {
  fake.answer.mockResolvedValue({ data: {}, error: null });
  const scheduledFor = "2026-12-24T21:30:00.000Z";

  await createOrder({
    ...order,
    details: { ...order.details, scheduledFor },
  });
  expect(fake.rpc.mock.lastCall?.[1].request.scheduled_for).toBe(scheduledFor);

  await createOrder(order);
  expect(fake.rpc.mock.lastCall?.[1].request).not.toHaveProperty(
    "scheduled_for",
  );
});

test.each([
  [
    { result: "total_changed", total_cents: 1 },
    { result: "total_changed", totalCents: 1 },
  ],
  [
    { result: "refused", reason: "closed" },
    { result: "refused", reason: "closed" },
  ],
  [
    { result: "refused", reason: "items", product_ids: ["a"] },
    { result: "refused", reason: "items", productIds: ["a"] },
  ],
  [
    { result: "refused", reason: "below_minimum", missing_cents: 2 },
    { result: "refused", reason: "below_minimum", missingCents: 2 },
  ],
  [
    { result: "refused", reason: "change", total_cents: 3 },
    { result: "refused", reason: "change", totalCents: 3 },
  ],
])("traduz %j", async (answer, expected) => {
  fake.answer.mockResolvedValue(ok(answer));

  expect(await createOrder(order)).toEqual(expected);
});

describe("erro", () => {
  test("cardápio apagado no meio repete uma vez com a mesma chave", async () => {
    fake.answer
      .mockResolvedValueOnce(failed("23503"))
      .mockResolvedValue(ok({ result: "created", public_token: "t" }));

    expect(await createOrder(order)).toEqual({ result: "created", token: "t" });
    expect(fake.rpc.mock.calls[1]).toEqual(fake.rpc.mock.calls[0]);
  });

  test("duas vezes seguidas fica sem resposta", async () => {
    fake.answer.mockResolvedValue(failed("23503"));

    expect(await createOrder(order)).toEqual({ result: "unavailable" });
    expect(fake.rpc).toHaveBeenCalledTimes(2);
  });

  test.each([
    ["22023", "invalid"],
    ["22P05", "invalid"],
    ["57014", "unavailable"],
    ["", "unavailable"],
  ])("código %j é %s, e o registro leva só ele", async (code, result) => {
    fake.answer.mockResolvedValue(failed(code));

    expect(await createOrder(order)).toEqual({ result });
    expect(vi.mocked(console.error).mock.calls).toEqual([
      ["Não foi possível gravar o pedido.", code],
    ]);
  });

  test("exceção não passa adiante nem vai ao registro", async () => {
    fake.answer.mockRejectedValue(new Error("11912345678"));

    expect(await createOrder(order)).toEqual({ result: "unavailable" });
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain(
      "119",
    );
  });
});

describe("o pedido de um envio sem resposta", () => {
  test("pergunta só com a chave", async () => {
    fake.answer.mockResolvedValue(ok({ result: "existing", public_token: "t" }));

    expect(await findOrder("chave")).toBe("t");
    expect(fake.rpc).toHaveBeenCalledWith("create_order", {
      request: { key: "chave" },
    });
  });

  test("chave que não virou pedido é nulo, e não erro", async () => {
    fake.answer.mockResolvedValue(failed("22023"));

    expect(await findOrder("chave")).toBeNull();
    expect(console.error).not.toHaveBeenCalled();
  });

  test("banco fora do ar é erro, só com o código", async () => {
    fake.answer.mockResolvedValue(failed("57014"));

    await expect(findOrder("chave")).rejects.toThrow(
      /^Não deu para procurar o pedido \(57014\)\.$/,
    );
  });
});
