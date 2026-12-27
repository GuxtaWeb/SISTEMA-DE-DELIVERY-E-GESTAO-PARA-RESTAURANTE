import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { readExpenseFilter, type ExpenseQuery } from "@/lib/panel/expenses";
import type { Expense } from "@/types/finance";
import { ExpenseList } from "./expense-list";
import { ExpenseResults } from "./expense-results";

vi.mock("next/navigation", async (original) => ({
  ...(await original<object>()),
  useRouter: () => ({}),
}));

const expense: Expense = {
  id: "e1",
  name: "Conta de luz",
  category: "energy",
  amountCents: 123456,
  spentOn: "2026-12-24",
  description: "Dezembro",
};
const filterOf = (query: ExpenseQuery) => readExpenseFilter(query, "2026-12-26");

const render = (count: number, query: ExpenseQuery = {}) =>
  renderToString(
    createElement(ExpenseList, {
      expenses: count ? [expense] : [],
      count,
      filter: filterOf(query),
    }),
  ).replaceAll("&amp;", "&").replaceAll("<!-- -->", "").replaceAll("\u00a0", " ");

test("vazia: diz de quê e convida a lançar", () => {
  expect(render(0)).toContain("Nenhuma despesa neste período.");
  const html = render(0, { categoria: "energy" });
  expect(html).toContain("Nenhuma despesa de Energia neste período.");
  expect(html).toContain('href="/admin/despesas/nova"');
});

test("a linha mostra tudo e leva o filtro para a edição", () => {
  const html = render(1, { categoria: "energy" });
  for (const text of ["Conta de luz", "R$ 1.234,56", "24/12/2026", "Dezembro"]) {
    expect(html).toContain(text);
  }
  expect(html).toContain('href="/admin/despesas/e1?categoria=energy"');
  expect(html).not.toContain("Páginas de despesas");
});

test("as pontas da paginação não são links", () => {
  const first = render(101);
  expect(first).toContain("Página 1 de 3");
  expect(first).toContain('href="/admin/despesas?pagina=2"');
  expect(first.match(/<a [^>]*pagina=/g)).toHaveLength(1);

  const last = render(101, { pagina: "3" });
  expect(last).toContain("Página 3 de 3");
  expect(last).not.toContain("pagina=4");
});

test("o total que falhou não leva a lista junto, nem vira zero", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const html = renderToString(
    await ExpenseResults({
      filter: filterOf({}),
      readTotal: async () => {
        throw new Error("prova");
      },
      readPage: async () => ({ expenses: [expense], count: 1, page: 1 }),
    }),
  );
  expect(html).toContain("Não deu para somar as despesas");
  expect(html).toContain("Conta de luz");
  expect(html).not.toContain("R$\u00a00,00");
});
