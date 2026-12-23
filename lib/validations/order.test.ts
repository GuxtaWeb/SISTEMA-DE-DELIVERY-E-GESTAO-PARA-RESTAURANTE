import { describe, expect, test } from "vitest";
import { orderSchema } from "./order";

const id = "00000000-0000-4000-8000-000000000001";

const address = {
  cep: "12345100",
  street: "Rua das Flores",
  number: "120",
  neighborhood: "Centro",
  complement: "",
  reference: "",
};
const details = {
  name: "Ana Souza",
  phone: "11912345678",
  address,
  payment: "pix",
  changeForCents: null,
  scheduledFor: null,
};
const item = { productId: id, quantity: 1, note: "", options: [] };
const order = { key: id, seenTotalCents: 3500, details, items: [item] };

const passes = (changes: object) =>
  orderSchema.safeParse({ ...order, ...changes }).success;
const withDetails = (changes: object) => ({
  details: { ...details, ...changes },
});
const withItem = (changes: object) => ({ items: [{ ...item, ...changes }] });

test("o pedido completo passa como veio", () => {
  expect(orderSchema.parse(order)).toEqual(order);
});

test("preço e total vindos de fora são descartados", () => {
  const sent = {
    ...order,
    totalCents: 1,
    details: { ...details, deliveryFeeCents: 0 },
    items: [{ ...item, priceCents: 1 }],
  };

  expect(orderSchema.parse(sent)).toEqual(order);
});

describe("texto", () => {
  test("controle e nulo viram espaço, e as pontas são aparadas", () => {
    const { details, items } = orderSchema.parse({
      ...order,
      ...withDetails({ name: "  Ana\u0000\nSouza\t " }),
      ...withItem({ note: "sem\u0000cebola" }),
    });

    expect(details.name).toBe("Ana Souza");
    expect(items[0].note).toBe("sem cebola");
  });

  test("meio emoji não chega ao banco", () => {
    const half = "😀".slice(0, 1);

    const { items } = orderSchema.parse({
      ...order,
      ...withItem({ note: `oi ${half}` }),
    });

    expect(items[0].note).toBe("oi \ufffd");
  });

  test.each([
    ["nome vazio", withDetails({ name: " \u0000 " })],
    ["nome grande", withDetails({ name: "a".repeat(81) })],
    ["sem rua", withDetails({ address: { ...address, street: "" } })],
    ["observação grande", withItem({ note: "a".repeat(141) })],
  ])("recusa %s", (_, changes) => {
    expect(passes(changes)).toBe(false);
  });
});

test.each([
  ["chave que não é uuid", { key: "abc" }],
  ["total negativo", { seenTotalCents: -1 }],
  ["total quebrado", { seenTotalCents: 10.5 }],
  ["telefone com máscara", withDetails({ phone: "(11) 91234-5678" })],
  ["CEP curto", withDetails({ address: { ...address, cep: "123" } })],
  ["pagamento inventado", withDetails({ payment: "fiado" })],
  ["troco fora do dinheiro", withDetails({ changeForCents: 5000 })],
  ["sem itens", { items: [] }],
  ["itens demais", { items: Array(101).fill(item) }],
  ["produto que não é uuid", withItem({ productId: "x-tacho" })],
  ["quantidade zero", withItem({ quantity: 0 })],
  ["quantidade acima de 20", withItem({ quantity: 21 })],
  ["opção com zero", withItem({ options: [{ optionId: id, quantity: 0 }] })],
])("recusa %s", (_, changes) => {
  expect(passes(changes)).toBe(false);
});

test("troco em dinheiro e retirada passam", () => {
  const pickup = { address: null, payment: "cash", changeForCents: 5000 };

  expect(passes(withDetails(pickup))).toBe(true);
});

test.each(["2026-12-24T21:30:00.000Z", "2026-12-24T18:30:00-03:00"])(
  "horário marcado com fuso passa: %s",
  (scheduledFor) => {
    expect(passes(withDetails({ scheduledFor }))).toBe(true);
  },
);

test.each([
  undefined,
  "",
  "amanhã",
  "2026-12-24",
  "2026-12-24T18:30:00",
  "2026-02-30T18:30:00Z",
  1798147800000,
])("horário marcado mal escrito é recusado: %j", (scheduledFor) => {
  expect(passes(withDetails({ scheduledFor }))).toBe(false);
});
