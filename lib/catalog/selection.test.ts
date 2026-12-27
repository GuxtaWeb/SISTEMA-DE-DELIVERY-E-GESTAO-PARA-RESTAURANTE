import { describe, expect, test } from "vitest";
import type { OptionGroup, ProductOption } from "@/types/catalog";
import {
  canQuickAdd,
  initialSelection,
  keepAvailable,
  matchMarks,
  missingInGroup,
  selectionFits,
  setOptionQuantity,
} from "./selection";

const option = (id: string, changes: Partial<ProductOption> = {}) => ({
  id,
  name: id,
  priceCents: 0,
  maxQuantity: 1,
  isAvailable: true,
  image: null,
  ...changes,
});

const size: OptionGroup = {
  id: "tamanho",
  kind: "size",
  name: "Tamanho",
  minSelect: 1,
  maxSelect: 1,
  options: [option("p"), option("g")],
};

const flavors: OptionGroup = {
  id: "sabores",
  kind: "extra",
  name: "Escolha 4 sabores",
  minSelect: 4,
  maxSelect: 4,
  options: [
    option("tradicional", { maxQuantity: 4 }),
    option("morango", { maxQuantity: 2 }),
    option("coco", { isAvailable: false }),
  ],
};

const removals: OptionGroup = {
  id: "sem",
  kind: "removal",
  name: "Tirar algo?",
  minSelect: 0,
  maxSelect: 2,
  options: [option("cebola"), option("tomate")],
};

const pick = (optionId: string, quantity = 1) => ({ optionId, quantity });

describe("setOptionQuantity", () => {
  test("em grupo de escolha única, troca a anterior", () => {
    expect(setOptionQuantity(size, [pick("p")], "g", 1)).toEqual([pick("g")]);
  });

  test("não mexe nas escolhas de outros grupos", () => {
    const chosen = setOptionQuantity(size, [pick("cebola"), pick("p")], "g", 1);

    expect(chosen).toEqual([pick("cebola"), pick("g")]);
  });

  test("zero desmarca", () => {
    expect(setOptionQuantity(removals, [pick("cebola")], "cebola", 0)).toEqual(
      [],
    );
  });

  test("para no limite da opção", () => {
    expect(setOptionQuantity(flavors, [], "morango", 3)).toEqual([
      pick("morango", 2),
    ]);
  });

  test("para no limite do grupo", () => {
    const chosen = [pick("tradicional", 3)];

    expect(setOptionQuantity(flavors, chosen, "morango", 2)).toEqual([
      pick("tradicional", 3),
      pick("morango", 1),
    ]);
  });

  test("com o grupo cheio, não marca mais uma", () => {
    const full = [pick("cebola"), pick("tomate")];
    const group = { ...removals, options: [...removals.options, option("x")] };

    expect(setOptionQuantity(group, full, "x", 1)).toEqual(full);
  });

  test("ignora opção que acabou", () => {
    expect(setOptionQuantity(flavors, [], "coco", 1)).toEqual([]);
  });
});

test("missingInGroup diz quantas faltam para o mínimo", () => {
  expect(missingInGroup(flavors, [pick("tradicional", 3)])).toBe(1);
  expect(missingInGroup(flavors, [pick("tradicional", 4)])).toBe(0);
  expect(missingInGroup(removals, [])).toBe(0);
});

describe("initialSelection", () => {
  test("já marca o primeiro tamanho disponível", () => {
    const soldOut = { ...size, options: [option("p", { isAvailable: false }), option("g")] };

    expect(initialSelection([soldOut, removals])).toEqual([pick("g")]);
  });

  test("não escolhe pela pessoa fora do tamanho", () => {
    expect(initialSelection([flavors])).toEqual([]);
  });
});

describe("selectionFits", () => {
  const groups = [size, flavors, removals];
  const complete = [pick("g"), pick("tradicional", 2), pick("morango", 2)];

  test("aceita uma escolha completa", () => {
    expect(selectionFits(groups, complete)).toBe(true);
  });

  test.each([
    ["faltando o tamanho", complete.slice(1)],
    ["com dois tamanhos", [...complete, pick("p")]],
    ["com opção desconhecida", [...complete, pick("sumiu")]],
    ["com opção que acabou", [pick("g"), pick("tradicional", 3), pick("coco")]],
    ["acima do limite da opção", [pick("g"), pick("tradicional"), pick("morango", 3)]],
  ])("recusa %s", (_, chosen) => {
    expect(selectionFits(groups, chosen)).toBe(false);
  });
});

describe("canQuickAdd", () => {
  test("só quando nada é obrigatório", () => {
    expect(canQuickAdd({ isAvailable: true, optionGroups: [removals] })).toBe(true);
    expect(canQuickAdd({ isAvailable: true, optionGroups: [size] })).toBe(false);
  });

  test("nunca com produto indisponível", () => {
    expect(canQuickAdd({ isAvailable: false, optionGroups: [] })).toBe(false);
  });
});

test("keepAvailable guarda da escolha antiga só o que o cardápio ainda aceita", () => {
  const groups = [size, flavors, removals];
  const old = [
    pick("g"),
    pick("morango", 3),
    pick("coco"),
    pick("sumiu"),
    pick("tomate"),
  ];
  expect(keepAvailable(groups, old)).toEqual([
    pick("g"),
    pick("morango", 2),
    pick("tomate"),
  ]);
});

describe("matchMarks", () => {
  const groups = [size, removals];
  const small = [{ optionId: "p", quantity: 1 }];

  test("troca o tamanho pelo que está marcado", () => {
    expect(
      matchMarks(groups, small, [
        { optionId: "p", isMarked: false },
        { optionId: "g", isMarked: true },
      ]),
    ).toEqual([{ optionId: "g", quantity: 1 }]);
  });

  test("sem diferença, nada muda", () => {
    expect(matchMarks(groups, small, [{ optionId: "p", isMarked: true }])).toBe(small);
  });

  test("ignora a opção que não é deste produto", () => {
    expect(matchMarks(groups, small, [{ optionId: "outra", isMarked: true }])).toBe(small);
  });
});
