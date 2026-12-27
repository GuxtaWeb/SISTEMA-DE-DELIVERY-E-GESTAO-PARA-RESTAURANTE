import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { orderWith } from "@/lib/orders/fixtures";
import type { AdminOrder } from "@/types/order";
import { ActionBar } from "./action-bar";

const render = (changes: Partial<AdminOrder>) =>
  renderToString(
    createElement(ActionBar, {
      order: orderWith(changes),
      savingTo: null,
      isBusy: false,
      notice: null,
      onChange: vi.fn(),
    }),
  );
const asks = (changes: Partial<AdminOrder>) =>
  render(changes).includes('aria-haspopup="dialog"');

test("o botão de avançar avisa que vai perguntar do Pix, e só ele", () => {
  expect(asks({ status: "confirmed" })).toBe(true);
  expect(asks({ status: "out" })).toBe(true);

  // Confirmar ainda não é preparo.
  expect(asks({ status: "pending" })).toBe(false);
  expect(asks({ status: "confirmed", paymentStatus: "paid" })).toBe(false);
  expect(asks({ status: "confirmed", paymentMethod: "cash" })).toBe(false);
  // Aqui só dá para voltar.
  expect(asks({ status: "completed" })).toBe(false);
  expect(asks({ status: "cancelled" })).toBe(false);
});

test("com os dados apagados, diz que não reabre, no lugar do botão", () => {
  const html = render({ status: "completed", customerName: null });

  expect(html).toContain("Este pedido não pode ser reaberto");
  expect(html).not.toContain("<button");
});
