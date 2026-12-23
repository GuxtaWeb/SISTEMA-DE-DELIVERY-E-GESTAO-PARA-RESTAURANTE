import { expect, test } from "vitest";
import { orderWith } from "./fixtures";
import {
  changeToTakeCents,
  customerPaymentText,
  itemTotalCents,
  paymentText,
} from "./payment";

test("pagamento em texto", () => {
  expect(paymentText(orderWith())).toBe("Pix, a receber");
  expect(paymentText(orderWith({ paymentStatus: "paid" }))).toBe("Pix, pago");
  expect(paymentText(orderWith({ paymentMethod: "cash" }))).toBe(
    "Dinheiro, a receber",
  );
  expect(
    paymentText(orderWith({ paymentMethod: "card", status: "cancelled" })),
  ).toBe("Cartão, não pago");
  expect(
    paymentText(orderWith({ status: "cancelled", paymentStatus: "paid" })),
  ).toBe("Pix, pago");
});

test.each([
  [{}, "Pix, esperando o restaurante confirmar"],
  [{ paymentStatus: "paid" }, "Pix, pagamento confirmado"],
  [{ paymentMethod: "cash" }, "Dinheiro, na entrega"],
  [{ paymentMethod: "card", fulfillment: "pickup" }, "Cartão, no balcão"],
  [{ status: "cancelled" }, "Pix"],
  [{ status: "cancelled", paymentStatus: "paid" }, "Pix, pagamento confirmado"],
] as const)("pagamento dito ao cliente: %o", (changes, text) => {
  expect(customerPaymentText(orderWith(changes))).toBe(text);
});

test("troco a levar", () => {
  expect(changeToTakeCents(orderWith({ changeForCents: 10000 }))).toBe(1310);
  expect(changeToTakeCents(orderWith())).toBeNull();
});

test("total da linha com opções e promoção", () => {
  expect(
    itemTotalCents({
      id: "i",
      name: "Costela",
      unitPriceCents: 5000,
      unitDiscountCents: 500,
      quantity: 2,
      note: null,
      options: [
        {
          id: "o",
          groupName: "Adicionais",
          kind: "extra",
          name: "Bacon",
          priceCents: 300,
          quantity: 2,
        },
      ],
    }),
  ).toBe(10200);
});
