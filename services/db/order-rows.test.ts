import { expect, test } from "vitest";
import { toAdminOrder, type ItemRow, type OrderRow } from "./order-rows";

const item = (id: string, created_at: string): ItemRow => ({
  id,
  name: id,
  unit_price_cents: 100,
  unit_discount_cents: 0,
  quantity: 1,
  note: null,
  created_at,
  order_item_options: [],
});

const row: OrderRow = {
  id: "o1",
  number: 7,
  status: "pending",
  fulfillment: "delivery",
  customer_name: "Pessoa de prova",
  customer_phone: "11912345678",
  delivery_zone_name: "Centro",
  address_cep: "01001000",
  address_street: "Rua de prova",
  address_number: "10",
  address_neighborhood: "Centro",
  address_complement: null,
  address_reference: null,
  subtotal_cents: 100,
  discount_cents: 0,
  delivery_fee_cents: 0,
  total_cents: 100,
  payment_method: "cash",
  payment_status: "pending",
  change_for_cents: null,
  scheduled_for: null,
  created_at: "2026-12-23T12:00:00+00:00",
  confirmed_at: null,
  preparing_at: null,
  ready_at: null,
  out_at: null,
  completed_at: null,
  cancelled_at: null,
  order_items: [],
};

test("telefone e endereço, com o que falta virando vazio", () => {
  const order = toAdminOrder(row);

  expect(order.customerPhone).toBe("11912345678");
  expect(order.address).toStrictEqual({
    cep: "01001000",
    street: "Rua de prova",
    number: "10",
    neighborhood: "Centro",
    complement: "",
    reference: "",
  });
});

test("na retirada não há endereço", () => {
  expect(toAdminOrder({ ...row, fulfillment: "pickup" }).address).toBeNull();
});

test("itens na ordem de criação, até o microssegundo, e por id no empate", () => {
  const items = [
    item("d", "2026-12-23T12:00:00.123456+00:00"),
    item("c", "2026-12-23T12:00:00.123455+00:00"),
    item("b", "2026-12-23T12:00:00+00:00"),
    item("a", "2026-12-23T12:00:00+00:00"),
  ];
  const order = toAdminOrder({ ...row, order_items: items });

  expect(order.items.map(({ id }) => id)).toEqual(["a", "b", "c", "d"]);
});

test("o horário marcado chega ao painel", () => {
  const scheduled_for = "2026-12-24T21:30:00+00:00";

  expect(toAdminOrder({ ...row, scheduled_for }).scheduledFor).toBe(
    scheduled_for,
  );
});

test("com os dados apagados, o pedido fica sem nome, telefone nem endereço", () => {
  const erased = toAdminOrder({
    ...row,
    status: "completed",
    customer_name: null,
    customer_phone: null,
    address_cep: null,
    address_street: null,
    address_number: null,
    address_neighborhood: null,
  });

  expect(erased).toMatchObject({
    customerName: null,
    customerPhone: null,
    address: null,
    deliveryZoneName: "Centro",
  });
});
