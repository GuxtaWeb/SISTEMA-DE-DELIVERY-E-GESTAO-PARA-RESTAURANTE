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

test("categoria com descrição ganha o ponto final", () => {
  expect(listTopics(demoCatalog).categories[0].text).toBe(
    `${first.description}.`,
  );
});

test("a descrição do cardápio lista as categorias na ordem do cadastro", () => {
  expect(describeMenu(demoCatalog.categories)).toBe(
    "Lanches, pizzas e petiscos, da horta, doces, açaí, bebidas e combos. Escolha, monte do seu jeito e peça.",
  );
});

test("só a primeira letra dos nomes seguintes fica minúscula", () => {
  const categories = ["XIS da casa", "Sucos DELL"].map((name) => ({
    ...first,
    name,
  }));

  expect(describeMenu(categories)).toBe(
    "XIS da casa e sucos DELL. Escolha, monte do seu jeito e peça.",
  );
});

test("sem categorias, a descrição é só o convite", () => {
  expect(describeMenu([])).toBe("Escolha, monte do seu jeito e peça.");
});
