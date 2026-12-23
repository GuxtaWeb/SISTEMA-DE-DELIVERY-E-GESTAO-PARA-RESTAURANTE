import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { expect, test } from "vitest";
import { demoRestaurant } from "@/services/demo/restaurant";
import { DeliveryEstimate } from "./delivery-estimate";

function render(acceptsPickup: boolean) {
  const fulfillment = {
    delivery: demoRestaurant.delivery,
    acceptsPickup,
  };
  return renderToString(
    createElement(DeliveryEstimate, { served: null, fulfillment }),
  );
}

test("sem CEP, a loja com balcão lembra que retirar não tem taxa", () => {
  expect(render(true)).toContain("Sem taxa para retirar no balcão");
});

test("sem retirada, só convida a ver a taxa", () => {
  const html = render(false);

  expect(html).toContain("Veja a taxa para o seu CEP");
  expect(html).not.toContain("balcão");
});
