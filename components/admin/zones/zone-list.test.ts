import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { expect, test, vi } from "vitest";
import type { DeliveryZone } from "@/types/restaurant";
import { ZoneList } from "./zone-list";

vi.mock("@/app/admin/(painel)/configuracoes/regioes/actions", () => ({
  setZoneActive: vi.fn(),
  sortZones: vi.fn(),
}));

const render = (acceptsPickup: boolean, zones: DeliveryZone[] = []) =>
  renderToString(
    createElement(ZoneList, {
      acceptsPickup,
      area: {
        cityCepRanges: [],
        zones,
        defaultFeeCents: 0,
        defaultMinOrderCents: 0,
      },
    }),
  );
const inactive: DeliveryZone = {
  id: "z1",
  name: "Centro",
  neighborhoods: [],
  cepRanges: [{ from: "12345000", to: "12345999" }],
  feeCents: null,
  minOrderCents: null,
  etaMinutes: null,
  isActive: false,
};

test("sem nenhuma região, diz o que acontece e convida a criar", () => {
  const html = render(true);

  expect(html).toContain("a loja só aceita retirada");
  expect(html).toContain('href="/admin/configuracoes/regioes/nova"');
  expect(html).not.toContain("Testar um CEP");
});

test("nenhuma região ativa: só fala em retirada se ela está ligada", () => {
  expect(render(true, [inactive])).toContain("a loja só aceita retirada");

  for (const html of [render(false), render(false, [inactive])]) {
    expect(html).toContain("a loja não recebe pedidos");
    expect(html).not.toContain("só aceita retirada");
  }
});
