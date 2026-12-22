import { describe, expect, test } from "vitest";
import type { PricedLine } from "@/types/order";
import { missingForMinimumCents, priceLine, priceOrder } from "./order-totals";

const line = (changes: Partial<PricedLine> = {}): PricedLine => ({
  unitPriceCents: 3000,
  promoPriceCents: null,
  options: [],
  quantity: 1,
  ...changes,
});

describe("item do pedido", () => {
  test("multiplica o preço pela quantidade", () => {
    expect(priceLine(line({ quantity: 3 }))).toEqual({
      subtotalCents: 9000,
      discountCents: 0,
      totalCents: 9000,
    });
  });

  test("cobra as opções em cada unidade do produto", () => {
    const withBacon = line({
      quantity: 2,
      options: [{ priceCents: 500, quantity: 1 }],
    });
    expect(priceLine(withBacon).totalCents).toBe(7000);
  });

  test("cobra a mesma opção mais de uma vez quando pedida em dobro", () => {
    const doubleBacon = line({ options: [{ priceCents: 500, quantity: 2 }] });
    expect(priceLine(doubleBacon).totalCents).toBe(4000);
  });

  test("registra a promoção como desconto e mantém o preço normal no subtotal", () => {
    expect(priceLine(line({ promoPriceCents: 2500, quantity: 2 }))).toEqual({
      subtotalCents: 6000,
      discountCents: 1000,
      totalCents: 5000,
    });
  });

  test("não aplica a promoção às opções", () => {
    const promoWithBacon = line({
      promoPriceCents: 2500,
      options: [{ priceCents: 500, quantity: 1 }],
    });
    expect(priceLine(promoWithBacon)).toEqual({
      subtotalCents: 3500,
      discountCents: 500,
      totalCents: 3000,
    });
  });

  test("ignora promoção cadastrada acima do preço normal", () => {
    expect(priceLine(line({ promoPriceCents: 3500 }))).toEqual({
      subtotalCents: 3000,
      discountCents: 0,
      totalCents: 3000,
    });
  });
});

describe("pedido completo", () => {
  test("reproduz o exemplo da documentação", () => {
    const lines = [
      line({
        promoPriceCents: 2500,
        quantity: 2,
        options: [{ priceCents: 500, quantity: 1 }],
      }),
    ];
    expect(priceOrder(lines, 800)).toEqual({
      subtotalCents: 7000,
      discountCents: 1000,
      deliveryFeeCents: 800,
      totalCents: 6800,
    });
  });

  test("soma itens diferentes", () => {
    const lines = [line({ quantity: 2 }), line({ unitPriceCents: 750 })];
    expect(priceOrder(lines, 0).totalCents).toBe(6750);
  });
});

describe("pedido mínimo", () => {
  const totals = {
    subtotalCents: 4000,
    discountCents: 500,
    deliveryFeeCents: 1000,
    totalCents: 4500,
  };

  test("conta os produtos com desconto e deixa a taxa de fora", () => {
    expect(missingForMinimumCents(totals, 4000)).toBe(500);
  });

  test("não falta nada quando o mínimo foi atingido", () => {
    expect(missingForMinimumCents(totals, 3500)).toBe(0);
    expect(missingForMinimumCents(totals, 2000)).toBe(0);
  });
});
