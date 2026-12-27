import { createElement, type ComponentProps } from "react";
import { renderToString } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { orderWith } from "@/lib/orders/fixtures";
import { closedDay, OrdersScreen } from "./orders-screen";
import { OrdersSource } from "./orders-source";

vi.mock("next/navigation", async (original) => ({
  ...(await original()),
  useSearchParams: () => new URLSearchParams(),
}));

type Props = ComponentProps<typeof OrdersSource>;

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
      createElement(OrdersScreen),
    ),
    // O React separa texto e valor com um comentário.
  ).replaceAll("<!-- -->", "");

test("o reembolsado fica no dia do cancelamento, como na busca", () => {
  const day = { today: "2026-12-27" } as Parameters<typeof closedDay>[2];
  const on = (changes: Parameters<typeof orderWith>[0]) =>
    closedDay(orderWith(changes), "America/Sao_Paulo", day);
  const completedAt = "2026-12-20T15:00:00Z";

  expect(on({ status: "completed", completedAt })).toBe("2026-12-20");
  expect(
    on({
      status: "cancelled",
      completedAt,
      cancelledAt: "2026-12-26T15:00:00Z",
    }),
  ).toBe("2026-12-26");
  expect(on({ status: "cancelled", completedAt })).toBe("2026-12-27");
});

test("o selo de leitura falhando vence o de tempo real", () => {
  expect(render({ isLive: false })).toContain("Sem tempo real");
  const stuck = render({ isLive: false, isStuck: true });

  expect(stuck).toContain("Os pedidos podem estar desatualizados");
  expect(stuck).not.toContain("Sem tempo real");
  expect(render()).not.toContain("Sem ");
});

test("o que chegou com a tela fechada ganha a faixa", () => {
  expect(render({ seenUpTo: 141 })).toContain("Pedido novo: 142");
  expect(render({ seenUpTo: 142 })).not.toContain("Pedido novo");
  expect(render()).not.toContain("Pedido novo");
});

test("o que ficou sem resposta vira aviso; o que chegou ao destino some", () => {
  const unsaved = {
    read: () => [
      { id: "a", number: 142, kind: "status", to: "confirmed" } as const,
      { id: "b", number: 90, kind: "status", to: "completed" } as const,
      { id: "c", number: 91, kind: "payment", to: "paid" } as const,
    ],
    keep: vi.fn(),
    forget: vi.fn(),
  };
  const html = render({
    unsaved,
    orders: [
      orderWith(),
      orderWith({ id: "c", number: 91, paymentStatus: "paid" }),
    ],
  });

  expect(html).toContain("Não deu para confirmar a mudança para Confirmado.");
  expect(html).toContain("Ver pedido 142");
  expect(html).toContain("Não deu para confirmar a mudança para Concluído.");
  // Fora da lista, não há para onde ir.
  expect(html).not.toContain("Ver pedido 90");
  expect(unsaved.forget.mock.calls).toEqual([["c"]]);
});
