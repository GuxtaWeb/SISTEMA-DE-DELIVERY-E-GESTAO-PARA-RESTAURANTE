import { describe, expect, test } from "vitest";
import {
  filterMenu,
  noFilters,
  readFilters,
  toMenuEntry,
  writeFilters,
  type MenuEntry,
} from "./menu-filter";

const entry = (id: string, changes: Partial<MenuEntry> = {}): MenuEntry => ({
  id,
  categorySlug: "lanches",
  text: id,
  isAvailable: true,
  hasOffer: false,
  ...changes,
});

const menu = [
  entry("x tacho"),
  entry("x bacon", { hasOffer: true }),
  entry("suco de maracuja", { categorySlug: "bebidas", isAvailable: false }),
];

const idsFor = (filters: Partial<typeof noFilters>) =>
  filterMenu(menu, { ...noFilters, ...filters }).map(({ id }) => id);

describe("filterMenu", () => {
  test("sem filtro, mostra tudo na ordem do cardápio", () => {
    expect(idsFor({})).toEqual(["x tacho", "x bacon", "suco de maracuja"]);
  });

  test.each([
    ["categoria", { category: "bebidas" }, ["suco de maracuja"]],
    ["promoção", { onlyOffers: true }, ["x bacon"]],
    ["disponíveis", { onlyAvailable: true }, ["x tacho", "x bacon"]],
    ["busca", { query: "Maracujá" }, ["suco de maracuja"]],
  ])("por %s", (_, filters, ids) => {
    expect(idsFor(filters)).toEqual(ids);
  });

  test("os filtros se somam", () => {
    expect(idsFor({ category: "lanches", query: "bacon" })).toEqual(["x bacon"]);
    expect(idsFor({ category: "bebidas", onlyAvailable: true })).toEqual([]);
  });
});

describe("filtros no endereço", () => {
  const known = ["lanches", "bebidas"];

  test("ida e volta", () => {
    const filters = {
      category: "lanches",
      query: "queijo & bacon",
      onlyOffers: true,
      onlyAvailable: true,
    };
    const address = new URLSearchParams(writeFilters(filters));
    expect(readFilters(address, known)).toEqual(filters);
  });

  test("sem filtro, o endereço fica limpo", () => {
    expect(writeFilters(noFilters)).toBe("");
    expect(writeFilters({ ...noFilters, query: "   " })).toBe("");
  });

  test("categoria que não existe mais é ignorada", () => {
    const address = new URLSearchParams("categoria=sushi");
    expect(readFilters(address, known)).toEqual(noFilters);
  });
});

test("toMenuEntry encontra pelo nome, pela descrição e pela categoria", () => {
  const entry = toMenuEntry(
    {
      id: "p1",
      name: "Pudim de leite",
      description: "Com bastante calda.",
      isAvailable: true,
      priceCents: 5490,
      promoPriceCents: 4990,
      optionGroups: [],
    },
    { slug: "doces", name: "Doces" },
  );
  expect(entry).toMatchObject({
    id: "p1",
    categorySlug: "doces",
    isAvailable: true,
    hasOffer: true,
  });
  for (const query of ["pudim", "calda", "DOCES", "leite pudim"]) {
    expect(filterMenu([entry], { ...noFilters, query })).toHaveLength(1);
  }
  expect(filterMenu([entry], { ...noFilters, query: "bolo" })).toEqual([]);
});
