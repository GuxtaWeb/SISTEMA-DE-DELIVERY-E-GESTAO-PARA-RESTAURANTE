import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { expect, test } from "vitest";
import { demoRestaurant } from "@/services/demo/restaurant";
import type { Fulfillment } from "@/types/restaurant";
import { CartTotals } from "./cart-totals";
import { CheckoutBar } from "./checkout-bar";

const noZones = { ...demoRestaurant.delivery, zones: [] };

function render(fulfillment: Fulfillment) {
  const props = { lines: [], fulfillment };
  return {
    totals: renderToString(createElement(CartTotals, props)),
    bar: renderToString(createElement(CheckoutBar, props)),
  };
}

test("só com retirada, não pergunta o CEP nem fala em entrega", () => {
  const { totals, bar } = render({ delivery: noZones, acceptsPickup: true });

  expect(totals).toContain("Só retirada no balcão, sem taxa.");
  expect(totals).not.toContain("CEP");
  expect(totals).not.toContain("Calcular");
  expect(bar).toContain('href="/checkout"');
  expect(bar).not.toContain("sem a entrega");
});

test("sem entrega nem retirada, diz logo e não leva ao checkout", () => {
  const { totals, bar } = render({ delivery: noZones, acceptsPickup: false });

  expect(totals).not.toContain("CEP");
  expect(totals).not.toContain("Só retirada");
  expect(bar).toContain("O restaurante ainda não informou onde entrega.");
  expect(bar).not.toContain('href="/checkout"');
});

test("com região, tudo como sempre", () => {
  const { totals, bar } = render(demoRestaurant);

  expect(totals).toContain("depende do CEP");
  expect(bar).toContain("Total sem a entrega");
  expect(bar).toContain('href="/checkout"');
});
