import { expect, test } from "vitest";
import type { PanelCategory } from "@/types/panel";
import {
  categoryFormOf,
  inUseText,
  orderByIds,
  productCountText,
  slidesGoneText,
} from "./categories";

test("a contagem de produtos fala no singular, no plural e no zero", () => {
  expect(productCountText(0)).toBe("Nenhum produto");
  expect(productCountText(1)).toBe("1 produto");
  expect(productCountText(3)).toBe("3 produtos");
});

test("com produtos, diz quantos são e o que fazer", () => {
  expect(inUseText(1)).toBe(
    "Há 1 produto nesta categoria, por isso não dá para apagar. Mude esse produto de categoria ou, se só quer tirar a categoria da loja, desligue “Aparece no cardápio” e salve.",
  );
  expect(inUseText(4)).toContain("Há 4 produtos nesta categoria");
  expect(inUseText(4)).toContain("Mude esses produtos de categoria");
});

test("avisa quantos slides do banner deixam de aparecer", () => {
  expect(slidesGoneText(0)).toBeNull();
  expect(slidesGoneText(1)).toBe(
    "1 slide do banner que leva a ela deixa de aparecer.",
  );
  expect(slidesGoneText(2)).toBe(
    "2 slides do banner que levam a ela deixam de aparecer.",
  );
});

test("a ordem nova vale na hora; quem não veio nela fica no fim", () => {
  const items = [{ id: "a" }, { id: "b" }, { id: "c" }];

  expect(orderByIds(items, ["c", "a"]).map(({ id }) => id)).toEqual([
    "c",
    "a",
    "b",
  ]);
  expect(items.map(({ id }) => id)).toEqual(["a", "b", "c"]);
});

test("o formulário leva só o que se edita", () => {
  const category: PanelCategory = {
    id: "1",
    slug: "lanches",
    name: "Lanches",
    description: "Na chapa",
    sceneId: "milho",
    isActive: false,
    productCount: 2,
    slideCount: 1,
  };

  expect(categoryFormOf(category)).toEqual({
    name: "Lanches",
    description: "Na chapa",
    sceneId: "milho",
    isActive: false,
  });
});
