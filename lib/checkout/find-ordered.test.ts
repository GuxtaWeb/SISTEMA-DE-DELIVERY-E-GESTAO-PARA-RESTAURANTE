import { expect, test } from "vitest";
import type { PublicOrderItem } from "@/types/order";
import { findOrdered } from "./find-ordered";

type Line = Parameters<typeof findOrdered>[0][number];

const line = (
  name: string,
  { note = "", quantity = 1, options = [] as [string, number][] } = {},
) =>
  ({
    item: {
      productId: `id-${name}`,
      note,
      quantity,
      options: options.map(([name, quantity]) => ({ optionId: name, quantity })),
    },
    product: { name },
    options: options.map(([name, quantity]) => ({ name, quantity })),
  }) as Line;

const ordered = (
  name: string,
  { note = null as string | null, quantity = 1, options = [] as [string, number][] } = {},
) =>
  ({
    name,
    note,
    quantity,
    options: options.map(([name, quantity]) => ({ name, quantity })),
  }) as PublicOrderItem;

test("acha o item, com a quantidade do pedido e não a do carrinho", () => {
  const lines = [line("X-Tacho", { quantity: 3 }), line("Suco")];

  expect(findOrdered(lines, [ordered("X-Tacho", { quantity: 2 })])).toEqual([
    { ...lines[0].item, quantity: 2 },
  ]);
});

test("a ordem das opções não importa; a escolha, sim", () => {
  const lines = [line("X-Tacho", { options: [["Ovo", 1], ["Bacon", 2]] })];

  expect(
    findOrdered(lines, [ordered("X-Tacho", { options: [["Bacon", 2], ["Ovo", 1]] })]),
  ).toHaveLength(1);
  expect(
    findOrdered(lines, [ordered("X-Tacho", { options: [["Bacon", 1], ["Ovo", 1]] })]),
  ).toEqual([]);
});

test("a observação casa como o banco a guardou", () => {
  const lines = [line("X-Tacho", { note: " sem\ncebola \ud83d" })];

  expect(
    findOrdered(lines, [ordered("X-Tacho", { note: "sem cebola \ufffd" })]),
  ).toHaveLength(1);
  expect(findOrdered(lines, [ordered("X-Tacho")])).toEqual([]);
});

test("o que já saiu do carrinho não aparece", () => {
  expect(findOrdered([line("Suco")], [ordered("X-Tacho")])).toEqual([]);
});
