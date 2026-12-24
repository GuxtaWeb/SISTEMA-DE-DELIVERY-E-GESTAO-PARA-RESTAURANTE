import { beforeEach, expect, test, vi } from "vitest";
import { readCustomer, readCustomers } from "./panel-customers";

const fake = vi.hoisted(() => ({ rpc: vi.fn() }));

vi.mock("@/lib/supabase/env", () => ({ getSupabaseEnv: () => ({ url: "" }) }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ supabase: { rpc: fake.rpc } }),
}));
vi.mock("./restaurant", () => ({
  getRestaurant: async () => ({ operation: { timeZone: "America/Manaus" } }),
}));

const id = "00000000-0000-4000-8000-000000000001";
const at = "2026-12-24T12:00:00+00:00";
const row = {
  id,
  name: "Ana",
  phone: "11900000001",
  orders: 2,
  spent_cents: 3290,
  last_order_at: at,
};

beforeEach(() => fake.rpc.mockReset());

test("a lista pede 20 por página e vira camelCase, com o fuso", async () => {
  fake.rpc.mockResolvedValue({
    data: { total: 21, customers: [row] },
    error: null,
  });

  expect(await readCustomers({ search: "an", page: 2 })).toEqual({
    total: 21,
    timeZone: "America/Manaus",
    customers: [
      {
        id,
        name: "Ana",
        phone: "11900000001",
        orders: 2,
        spentCents: 3290,
        lastOrderAt: at,
      },
    ],
  });
  expect(fake.rpc).toHaveBeenCalledWith("search_customers", {
    search: "an",
    page_number: 2,
    page_size: 20,
  });
});

test("a ficha converte endereços e pedidos; campo nulo vira vazio", async () => {
  fake.rpc.mockResolvedValue({
    data: {
      ...row,
      created_at: at,
      addresses: [
        {
          id,
          cep: "01001000",
          street: "Praça da Sé",
          number: "1",
          neighborhood: "Sé",
          complement: null,
          reference: null,
        },
      ],
      orders_total: 1,
      order_list: [
        {
          id,
          number: 7,
          status: "completed",
          fulfillment: "pickup",
          total_cents: 3290,
          payment_method: "pix",
          payment_status: "paid",
          created_at: at,
        },
      ],
    },
    error: null,
  });
  const found = await readCustomer(id, 1);

  expect(found?.timeZone).toBe("America/Manaus");
  expect(found?.customer.createdAt).toBe(at);
  expect(found?.customer.ordersTotal).toBe(1);
  expect(found?.customer.addresses[0]).toMatchObject({
    complement: "",
    reference: "",
  });
  expect(found?.customer.orderList[0]).toEqual({
    id,
    number: 7,
    status: "completed",
    fulfillment: "pickup",
    totalCents: 3290,
    paymentMethod: "pix",
    paymentStatus: "paid",
    createdAt: at,
  });
  expect(fake.rpc).toHaveBeenCalledWith("get_customer", {
    customer_id: id,
    page_number: 1,
    page_size: 20,
  });
});

test("cliente que não existe é nulo", async () => {
  fake.rpc.mockResolvedValue({ data: null, error: null });

  expect(await readCustomer(id, 1)).toBeNull();
});

test("falha guarda o código e não repete a mensagem do banco", async () => {
  fake.rpc.mockResolvedValue({
    data: null,
    error: { code: "57014", message: "demorou buscando Ana" },
  });
  const error = await readCustomers({ search: "Ana", page: 1 }).catch(
    (error) => error,
  );

  expect(error.code).toBe("57014");
  expect(error.message).not.toContain("Ana");
});

test("forma inesperada é erro", async () => {
  fake.rpc.mockResolvedValue({ data: { total: "1" }, error: null });

  await expect(readCustomers({ search: "", page: 1 })).rejects.toThrow();
});
