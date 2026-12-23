import { beforeEach, describe, expect, test, vi } from "vitest";
import { readOrder } from "./read-order";

const fake = vi.hoisted(() => ({
  getSource: vi.fn(),
  getPublicOrder: vi.fn(),
}));

vi.mock("@/services/source", () => ({ getSource: fake.getSource }));
vi.mock("@/services/order-status", () => ({
  getPublicOrder: fake.getPublicOrder,
}));

const row = {
  number: 142,
  status: "pending",
  fulfillment: "delivery",
  created_at: "c",
  scheduled_for: null,
  confirmed_at: null,
  preparing_at: null,
  ready_at: null,
  out_at: null,
  completed_at: null,
  cancelled_at: null,
  eta_minutes: 35,
  neighborhood: "Centro",
  items: [
    {
      name: "X-Tacho",
      quantity: 2,
      unit_price_cents: 1500,
      unit_discount_cents: 100,
      note: null,
      options: [
        { group_name: "Extras", name: "Ovo", price_cents: 200, quantity: 1 },
      ],
    },
  ],
  subtotal_cents: 3400,
  discount_cents: 200,
  delivery_fee_cents: 500,
  total_cents: 3700,
  payment_method: "pix",
  payment_status: "pending",
  change_for_cents: null,
  pix: null,
  // O que não é da página não passa.
  customer_phone: "11912345678",
};

beforeEach(() => {
  fake.getSource.mockReset().mockReturnValue({});
  fake.getPublicOrder.mockReset().mockResolvedValue(row);
});

describe("readOrder", () => {
  test("sem banco, não há pedido", async () => {
    fake.getSource.mockReturnValue(null);

    expect(await readOrder("t")).toBeNull();
    expect(fake.getPublicOrder).not.toHaveBeenCalled();
  });

  test("pedido que não existe é nulo", async () => {
    fake.getPublicOrder.mockResolvedValue(null);

    expect(await readOrder("t")).toBeNull();
  });

  test("converte para o formato da página", async () => {
    const order = await readOrder("t");

    expect(order).toMatchObject({
      number: 142,
      createdAt: "c",
      etaMinutes: 35,
      totalCents: 3700,
      paymentMethod: "pix",
      items: [
        {
          unitPriceCents: 1500,
          unitDiscountCents: 100,
          options: [{ groupName: "Extras", priceCents: 200 }],
        },
      ],
    });
    expect(JSON.stringify(order)).not.toContain("11912345678");
  });
});
