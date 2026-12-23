import { expect, test } from "vitest";
import { orderWith } from "./fixtures";
import { changeToTakeCents, itemTotalCents, paymentText } from "./payment";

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
