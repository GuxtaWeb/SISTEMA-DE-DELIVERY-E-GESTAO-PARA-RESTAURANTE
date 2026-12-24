import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { ZoneList } from "./zone-list";

vi.mock("@/app/admin/(painel)/configuracoes/regioes/actions", () => ({
  setZoneActive: vi.fn(),
  sortZones: vi.fn(),
}));

test("sem nenhuma região, diz o que acontece e convida a criar", () => {
  const html = renderToString(
    createElement(ZoneList, {
      area: {
        cityCepRanges: [],
        zones: [],
        defaultFeeCents: 0,
        defaultMinOrderCents: 0,
      },
    }),
  );

  expect(html).toContain("a loja só aceita retirada");
  expect(html).toContain('href="/admin/configuracoes/regioes/nova"');
  expect(html).not.toContain("Testar um CEP");
});
