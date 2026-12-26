import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { expect, test } from "vitest";
import { orderWith } from "@/lib/orders/fixtures";
import type { PublicOrder } from "@/types/order";
import { OrderScreen } from "./order-screen";

const render = (changes: Partial<PublicOrder>) =>
  renderToString(
    createElement(OrderScreen, {
      order: {
        ...orderWith(),
        etaMinutes: null,
        neighborhood: null,
        items: [],
        pix: null,
        ...changes,
      },
      phone: "1133334444",
      timeZone: "America/Sao_Paulo",
      now: Date.parse("2026-12-23T22:50:00Z"),
      header: null,
    }),
  );

test("Pix sem confirmação: diz isso, sem prometer que o preparo espera", () => {
  const html = render({ status: "confirmed" });

  expect(html).toContain("O restaurante ainda não confirmou o Pix.");
  expect(html).not.toMatch(/preparo começa (quando|assim que|depois)/);
  // O restaurante pode seguir sem o Pix: as etapas valem do mesmo jeito.
  expect(render({ status: "preparing" })).toContain(
    "A cozinha está preparando tudo.",
  );
});

test("Pix confirmado ou outro pagamento: nada sobre o Pix", () => {
  for (const changes of [
    { paymentStatus: "paid" },
    { paymentMethod: "cash" },
  ] as const) {
    expect(render({ status: "confirmed", ...changes })).not.toContain(
      "ainda não confirmou o Pix",
    );
  }
});
