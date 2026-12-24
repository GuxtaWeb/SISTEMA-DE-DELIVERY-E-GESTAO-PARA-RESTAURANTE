import { describe, expect, test } from "vitest";
import { freeSlug, RESERVED_CATEGORY_SLUGS, toSlug } from "./slug";

describe("toSlug", () => {
  test.each([
    ["Lanches", "lanches"],
    ["  Pizzas e petiscos! ", "pizzas-e-petiscos"],
    ["Açaí, 500 ml", "acai-500-ml"],
    ["Pão -- de -- queijo", "pao-de-queijo"],
    ["🍔🍟", ""],
    ["", ""],
  ])("%j vira %j", (name, slug) => {
    expect(toSlug(name)).toBe(slug);
  });
});

describe("freeSlug", () => {
  test.each([
    ["doces", [], "doces"],
    ["doces", ["doces"], "doces-2"],
    ["doces", ["doces", "doces-2", "doces-4"], "doces-3"],
    ["", [], "categoria"],
    ["", ["categoria"], "categoria-2"],
  ])("%j com %j vira %j", (base, taken, slug) => {
    expect(freeSlug(base, taken, "categoria")).toBe(slug);
  });
});

test("os endereços que o cardápio usa ficam reservados", () => {
  expect(freeSlug("promocoes", [...RESERVED_CATEGORY_SLUGS], "categoria")).toBe("promocoes-2");
  expect(freeSlug("tudo", [...RESERVED_CATEGORY_SLUGS], "categoria")).toBe("tudo-2");
});
