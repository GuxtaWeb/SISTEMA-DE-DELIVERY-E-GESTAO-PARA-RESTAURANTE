import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { orderWith } from "@/lib/orders/fixtures";
import type { AdminOrder } from "@/types/order";
import { OrderDetail } from "./order-detail";

const address = {
  cep: "01001000",
  street: "Rua de prova",
  number: "10",
  neighborhood: "Centro",
  complement: "",
  reference: "",
};
const erased = { customerName: null, customerPhone: null, address: null };

const detail = (changes: Partial<AdminOrder>) =>
  renderToString(
    createElement(OrderDetail, {
      order: orderWith({ deliveryZoneName: "Região de prova", ...changes }),
      timeZone: "America/Sao_Paulo",
      now: null,
      titleRef: null,
      isSavingPayment: false,
      isBusy: false,
      onBack: vi.fn(),
      onTogglePayment: vi.fn(),
      cancel: null,
    }),
  ).replaceAll("<!-- -->", "");

test("o pedido mostra de quem é, com o telefone para ligar, e aonde vai", () => {
  const html = detail({ address });

  expect(html).toContain("Mariana");
  expect(html).toContain('href="tel:+5511912345678"');
  expect(html).toContain("Rua de prova");
});

test("com os dados apagados, diz que foram, sem telefone, e a região fica", () => {
  const html = detail({ ...erased, status: "completed" });

  expect(html).toContain("Cliente apagado");
  expect(html).not.toContain("tel:");
  expect(html).toContain("Endereço apagado");
  expect(html).toContain("Região: Região de prova");
  expect(html).not.toContain("Retirada");
});

test("na retirada não há endereço para apagar", () => {
  const html = detail({ ...erased, status: "completed", fulfillment: "pickup" });

  expect(html).toContain("Retirada no balcão.");
  expect(html).not.toContain("Endereço apagado");
});
