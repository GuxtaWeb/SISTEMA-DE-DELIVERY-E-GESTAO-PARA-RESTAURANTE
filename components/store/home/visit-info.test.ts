import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { demoRestaurant } from "@/services/demo/restaurant";
import type { Restaurant } from "@/types/restaurant";
import { VisitInfo } from "./visit-info";

vi.mock("next/cache", () => ({ io: async () => {} }));

const render = (changes: Partial<Restaurant> = {}) =>
  renderToString(
    createElement(VisitInfo, {
      restaurant: { ...demoRestaurant, ...changes },
    }),
    // O React separa texto e valor com um comentário.
  ).replaceAll("<!-- -->", "");

const noZones = { ...demoRestaurant.delivery, zones: [] };

test("com regiões, as duas comandas", () => {
  const html = render();

  expect(html).toContain("Até a sua porta");
  expect(html).toContain("Onde entregamos");
  expect(html).toContain("Bairros, taxas e prazos de exemplo.");
});

test("sem pedido mínimo, nada de R$ 0,00", () => {
  const zoneWith = (minOrderCents: number, etaMinutes: number | null) => ({
    delivery: {
      ...demoRestaurant.delivery,
      zones: [
        { ...demoRestaurant.delivery.zones[0], minOrderCents, etaMinutes },
      ],
    },
  });

  expect(render(zoneWith(2000, 40))).toMatch(
    /Cerca de 40 min\. Pedido mínimo de R\$\s20,00\./,
  );
  const free = render(zoneWith(0, 40));
  expect(free).toContain("Cerca de 40 min.");
  expect(free).not.toContain("Pedido mínimo");
  // Sem prazo nem mínimo, não sobra parágrafo vazio.
  expect(render(zoneWith(0, null))).not.toMatch(/<p[^>]*><\/p>/);
});

test("sem regiões e com retirada, a comanda é só da retirada", () => {
  const html = render({ delivery: noZones });

  expect(html).toContain(">Retirada</h3>");
  expect(html).toContain("Retirada no balcão");
  expect(html).not.toContain("Onde entregamos");
  expect(html).not.toContain("<ul></ul>");
  expect(html).not.toContain("border-dashed");
  expect(html).not.toContain("de exemplo");
  expect(html).toContain(">Horários</h2>");
  expect(html).not.toContain("Até a sua porta");
  expect(html).toContain('id="entrega"');
});

test("sem horário cadastrado, diz isso em vez da semana toda fechada", () => {
  const operation = { ...demoRestaurant.operation, shifts: [] };
  const html = render({ operation });

  expect(html).toContain("O restaurante ainda não informou os horários.");
  expect(html).not.toContain("Segunda");
  expect(html).not.toContain("Fechado");
});

test("sem regiões nem retirada, só os horários, sem coluna vazia", () => {
  const html = render({ delivery: noZones, acceptsPickup: false });

  expect(html.match(/<h3/g)).toHaveLength(1);
  expect(html).toContain("Quando abrimos");
  expect(html).toContain("max-w-xl");
  expect(html).not.toContain("grid-cols");
});
