import { createElement, type ComponentProps } from "react";
import { renderToString } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { orderWith } from "@/lib/orders/fixtures";
import { OrderAlerts } from "./order-alerts";
import { OrdersSource } from "./orders-source";

type Props = ComponentProps<typeof OrdersSource>;

/** Como nas telas que não são a de Pedidos: sem `onSelect`. */
const render = (props: Partial<Props> = {}) =>
  renderToString(
    createElement(
      OrdersSource,
      {
        orders: [orderWith()],
        timeZone: "America/Sao_Paulo",
        isLive: true,
        changeStatus: vi.fn(),
        changePayment: vi.fn(),
        ...props,
      },
      createElement(OrderAlerts),
    ),
  ).replaceAll("<!-- -->", "");

test("fora de Pedidos, só a falta de conexão aparece", () => {
  expect(render({ isLive: false })).not.toContain("Sem ");
  expect(render({ isLive: false, isStuck: true })).toContain("Sem conexão");
});

test("o pedido novo avisa em qualquer tela", () => {
  const html = render({ seenUpTo: 141 });

  expect(html).toContain("Pedido novo: 142");
  expect(html).toContain("Ver pedido");
});

test("sem os pedidos na memória, nada deles aparece", () => {
  expect(render({ orders: null, seenUpTo: 141 })).not.toContain("Pedido");
});

test("sem a escuta em volta, não desenha nada", () => {
  expect(renderToString(createElement(OrderAlerts))).toBe("");
});
