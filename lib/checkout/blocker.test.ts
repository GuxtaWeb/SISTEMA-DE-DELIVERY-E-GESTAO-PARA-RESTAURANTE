import { describe, expect, test } from "vitest";
import type { CartLine } from "@/types/cart";
import type { OrderTotals } from "@/types/order";
import { describeBlocker, describeMinimum } from "./blocker";

const open = { isOpen: true, closesAt: "23:00" } as const;
const closed = {
  isOpen: false,
  nextOpening: { daysAhead: 0, weekday: 2, opensAt: "18:00" },
} as const;

const line = (problem: CartLine["problem"]) => ({ problem });
const totals = (productsCents: number): OrderTotals => ({
  subtotalCents: productsCents,
  discountCents: 0,
  deliveryFeeCents: 500,
  totalCents: productsCents + 500,
});
const centro = { minOrderCents: 2500, zoneName: "Centro" };

const ready = {
  status: open,
  lines: [line(null)],
  totals: totals(3000),
  served: centro,
};

describe("describeBlocker", () => {
  test("libera com a loja aberta, itens certos e mínimo atingido", () => {
    expect(describeBlocker(ready)).toBeNull();
  });

  test("loja fechada impede, e diz quando abre", () => {
    expect(describeBlocker({ ...ready, status: closed })).toBe(
      "Fechado agora. Abre hoje às 18h.",
    );
  });

  test("fechada sem previsão", () => {
    const status = { isOpen: false, nextOpening: null } as const;
    expect(describeBlocker({ ...ready, status })).toBe("Fechado no momento.");
  });

  test("item com problema impede", () => {
    const lines = [line(null), line("unavailable")];
    expect(describeBlocker({ ...ready, lines })).toBe(
      "Um item do carrinho mudou e precisa da sua atenção.",
    );
  });

  test("abaixo do mínimo impede, e a taxa não conta", () => {
    expect(describeBlocker({ ...ready, totals: totals(2400) })).toBe(
      "Faltam R$\u00a01,00 para o pedido mínimo de R$\u00a025,00 em Centro.",
    );
  });

  test("sem entrega não há mínimo", () => {
    const pickup = { ...ready, totals: totals(100), served: null };
    expect(describeBlocker(pickup)).toBeNull();
  });
});

test("describeMinimum cala quando já passou do mínimo", () => {
  expect(describeMinimum(totals(2500), centro)).toBeNull();
});
