import { expect, test } from "vitest";
import { demoCatalog } from "@/services/demo/catalog";
import { describeMenu, listTopics } from "./menu-topics";

const [first] = demoCatalog.categories;

test.each(["", "   "])("categoria sem descrição (%j) fica sem texto", (description) => {
  const topics = listTopics({
    categories: [{ ...first, description }],
    products: [],
  });

  expect(topics.categories[0].text).toBe("");
});

test.each([
  ["Carne na chapa", "Carne na chapa."],
  ["Carne na chapa.", "Carne na chapa."],
  ["Com fome? ", "Com fome?"],
])("a descrição %j termina com um ponto só", (description, text) => {
  const topics = listTopics({
    categories: [{ ...first, description }],
    products: [],
  });

  expect(topics.categories[0].text).toBe(text);
});

test("a descrição do cardápio lista as categorias na ordem do cadastro", () => {
  expect(describeMenu(demoCatalog.categories)).toBe(
    "Lanches, Pizzas e petiscos, Da horta, Doces, Açaí, Bebidas e Combos. Escolha, monte do seu jeito e peça.",
  );
});

test("os nomes saem como o dono escreveu", () => {
  const categories = ["Lanches", "PF e marmitas"].map((name) => ({
    ...first,
    name,
  }));

  expect(describeMenu(categories)).toBe(
    "Lanches e PF e marmitas. Escolha, monte do seu jeito e peça.",
  );
});

test("sem categorias, a descrição não convida a pedir", () => {
  expect(describeMenu([])).toBe(
    "O cardápio ainda está sendo montado. Volte daqui a pouco.",
  );
});
