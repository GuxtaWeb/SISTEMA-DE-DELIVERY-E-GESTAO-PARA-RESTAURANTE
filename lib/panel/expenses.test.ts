import { expect, test } from "vitest";
import {
  expenseCountText,
  expenseFormOf,
  expensePageCount,
  expensesHref,
  EXPENSES_PATH,
  readExpenseFilter,
} from "./expenses";

const today = "2026-12-26";
const month = { key: "mes", from: "2026-12-01", to: today };

test("sem nada no endereço: este mês, todas as categorias, página 1", () => {
  expect(readExpenseFilter({}, today)).toEqual({
    period: month,
    category: null,
    page: 1,
  });
});

test("o que o endereço tem de estranho não filtra", () => {
  for (const pagina of ["0", "-2", "1.5", "abc", "9999999", ["2", "3"]]) {
    expect(readExpenseFilter({ pagina }, today).page).toBe(1);
  }
  expect(readExpenseFilter({ pagina: "999999" }, today).page).toBe(100_000);
  for (const categoria of ["lucro", "toString", "", ["rent", "rent"]]) {
    expect(readExpenseFilter({ categoria }, today).category).toBeNull();
  }
});

test("o endereço leva o filtro inteiro e volta igual", () => {
  for (const query of [
    {},
    { periodo: "hoje", categoria: "rent" },
    { periodo: "7-dias", pagina: "3" },
    { periodo: "personalizado", de: "2026-01-05", ate: "2026-02-01", categoria: "other", pagina: "2" },
  ]) {
    const filter = readExpenseFilter(query, today);
    const href = expensesHref(EXPENSES_PATH, filter);
    const { searchParams, pathname } = new URL(href, "http://loja");
    expect(pathname).toBe(EXPENSES_PATH);
    expect(readExpenseFilter(Object.fromEntries(searchParams), today)).toEqual(filter);
  }
  expect(expensesHref(EXPENSES_PATH, readExpenseFilter({}, today))).toBe(EXPENSES_PATH);
});

test("páginas de 50 e a contagem por extenso", () => {
  expect([0, 1, 50, 51, 100, 101].map(expensePageCount)).toEqual([1, 1, 1, 2, 2, 3]);
  expect([1, 2, 1200].map(expenseCountText)).toEqual([
    "1 despesa",
    "2 despesas",
    "1.200 despesas",
  ]);
});

test("a despesa vira formulário, com a descrição nula em branco", () => {
  const rest = {
    name: "Aluguel",
    category: "rent" as const,
    amountCents: 100,
    spentOn: today,
  };
  expect(expenseFormOf({ id: "e1", ...rest, description: null })).toEqual({
    ...rest,
    description: "",
  });
});
