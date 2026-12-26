import { expect, test } from "vitest";
import type { PanelCategory, PanelProduct } from "@/types/panel";
import { groupPromotions, promotionWarnings } from "./promotions";

const NOW = new Date("2026-12-24T12:00:00Z");

const product = (id: string, changes: Partial<PanelProduct> = {}): PanelProduct => ({
  id,
  slug: id,
  kind: "simple",
  categoryId: "c",
  name: id,
  description: "Prova",
  sceneId: null,
  photo: null,
  priceCents: 2000,
  promoPriceCents: 1500,
  promoStartsAt: null,
  promoEndsAt: null,
  badge: null,
  isActive: true,
  isAvailable: true,
  isFeatured: false,
  isBestSeller: false,
  groupIds: [],
  comboItems: [],
  comboNames: [],
  slideCount: 0,
  ...changes,
});

const category = (id: string, isActive: boolean): PanelCategory => ({
  id,
  slug: id,
  name: "Lanches",
  description: "",
  sceneId: "brasa",
  isActive,
  productCount: 1,
  slideCount: 0,
});

const ids = (list: PanelProduct[]) => list.map(({ id }) => id);

test("separa em três grupos, cada um na sua ordem, e ignora quem não tem promoção", () => {
  const { running, upcoming, ended } = groupPromotions(
    [
      product("sem-fim"),
      product("acaba-depois", { promoEndsAt: "2026-12-30T00:00:00Z" }),
      product("acaba-antes", { promoEndsAt: "2026-12-25T00:00:00Z" }),
      product("comeca-depois", { promoStartsAt: "2026-12-30T00:00:00Z" }),
      product("comeca-antes", { promoStartsAt: "2026-12-25T00:00:00Z" }),
      product("acabou-faz-tempo", { promoEndsAt: "2026-12-01T00:00:00Z" }),
      product("acabou-agora", { promoEndsAt: "2026-12-24T12:00:00Z" }),
      product("normal", { promoPriceCents: null }),
    ],
    NOW,
  );

  expect(ids(running)).toEqual(["acaba-antes", "acaba-depois", "sem-fim"]);
  expect(ids(upcoming)).toEqual(["comeca-antes", "comeca-depois"]);
  expect(ids(ended)).toEqual(["acabou-agora", "acabou-faz-tempo"]);
});

test("muda de grupo com o relógio", () => {
  const item = product("a", { promoStartsAt: "2026-12-24T12:00:00Z" });
  expect(ids(groupPromotions([item], new Date("2026-12-24T11:59:00Z")).upcoming)).toEqual(["a"]);
  expect(ids(groupPromotions([item], NOW).running)).toEqual(["a"]);
});

test("avisa o que está escondido ou esgotado", () => {
  const context = { products: [] as PanelProduct[], categories: [category("c", true), category("x", false)], now: NOW };
  const warnings = (item: PanelProduct) =>
    promotionWarnings(item, { ...context, products: [item] });

  expect(warnings(product("a"))).toEqual([]);
  expect(warnings(product("a", { isActive: false, isAvailable: false }))).toEqual([
    "Escondido: os clientes não veem",
    "Esgotado hoje",
  ]);
  expect(warnings(product("a", { categoryId: "x" }))).toEqual([
    "Categoria escondida: os clientes não veem",
  ]);
  // O combo esgota também pelos itens.
  const combo = product("k", { kind: "combo", comboItems: [{ productId: "a", quantity: 1 }] });
  const item = product("a", { isAvailable: false });
  expect(promotionWarnings(combo, { ...context, products: [combo, item] })).toEqual([
    "Aparece esgotado na loja por causa de um produto dele",
  ]);
});
