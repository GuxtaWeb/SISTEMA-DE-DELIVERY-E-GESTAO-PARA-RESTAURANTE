import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { expect, test, vi } from "vitest";
import type { PaymentForm } from "@/types/settings";
import { DeliveryScreen } from "./delivery-screen";
import { PaymentScreen, testCode } from "./payment-screen";

const payment: PaymentForm = {
  pix: true,
  cash: true,
  card: false,
  pixKeyType: "",
  pixKey: "",
  pixName: "",
  pixCity: "",
};

const render = (initial: PaymentForm) =>
  renderToString(createElement(PaymentScreen, { initial, save: vi.fn() }));

test("a chave só aparece depois de escolher o tipo", () => {
  expect(render(payment)).not.toContain('name="pixKey"');
  expect(render({ ...payment, pixKeyType: "email" })).toContain(
    'name="pixKey"',
  );
});

test("o teste no banco só com os dados do Pix válidos", () => {
  const filled: PaymentForm = {
    ...payment,
    pix: false,
    pixKeyType: "email",
    pixKey: "loja@example.com",
    pixName: "Tacho",
    pixCity: "Cidade",
  };

  expect(testCode(payment)).toBeNull();
  expect(testCode({ ...filled, pixName: "" })).toBeNull();
  expect(testCode({ ...filled, pixKey: "loja@" })).toBeNull();
  expect(testCode(filled)).toContain("loja@example.com");
  expect(render(filled)).toContain("Teste no seu banco");
});

test("cada faixa da cidade tem nome próprio", () => {
  const html = renderToString(
    createElement(DeliveryScreen, {
      initial: {
        acceptsPickup: true,
        cityCepRanges: [{ from: "12345-000", to: "" }],
        defaultFeeCents: 500,
        defaultMinOrderCents: 0,
      },
      save: vi.fn(),
    }),
  );

  expect(html).toContain('aria-label="Até, faixa 1"');
  expect(html).toContain('aria-label="Remover faixa 1"');
});
