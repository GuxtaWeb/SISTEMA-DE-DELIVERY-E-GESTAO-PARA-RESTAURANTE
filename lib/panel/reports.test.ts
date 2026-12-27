import { expect, test } from "vitest";
import { readFinanceView } from "./finance-view";
import {
  expensePeriod,
  exportHref,
  readReportQuery,
  reportsHref,
  reportsKeep,
  salePageCount,
  tabOptions,
} from "./reports";

const TODAY = "2026-12-26";
const chosen = {
  periodo: "personalizado",
  de: "2026-12-01",
  ate: "2026-12-10",
  comparar: "datas",
  comparar_de: "2025-12-01",
  comparar_ate: "2025-12-10",
};

test.each([
  [{}, "vendas", 1],
  [{ aba: "despesas", pagina: "3" }, "despesas", 3],
  [{ aba: "x", pagina: "0" }, "vendas", 1],
  [{ aba: ["despesas"], pagina: "-2" }, "vendas", 1],
  [{ pagina: "999999" }, "vendas", 100_000],
])("o endereço %j é a aba %s, página %i", (query, tab, page) => {
  expect(readReportQuery(query)).toEqual({ tab, page });
});

test("os links levam o período e a comparação inteiros", () => {
  const view = readFinanceView(chosen, TODAY);
  const rest = new URLSearchParams(chosen).toString();

  expect(exportHref(view, "resumo")).toBe(
    `/admin/financeiro/exportar?relatorio=resumo&${rest}`,
  );
  expect(reportsHref(view, "despesas", 2)).toBe(
    `/admin/financeiro/relatorios?${rest}&aba=despesas&pagina=2`,
  );
  // Trocar de aba volta à primeira página.
  expect(tabOptions(view, "despesas")).toEqual([
    { label: "Vendas", href: `/admin/financeiro/relatorios?${rest}`, isCurrent: false },
    {
      label: "Despesas",
      href: `/admin/financeiro/relatorios?${rest}&aba=despesas`,
      isCurrent: true,
    },
  ]);
  expect(reportsKeep(view, "despesas")).toEqual({
    comparar: "datas",
    comparar_de: "2025-12-01",
    comparar_ate: "2025-12-10",
    aba: "despesas",
  });
});

test("para /admin/despesas, mês passado vira as duas datas", () => {
  const { period } = readFinanceView({ periodo: "mes-passado" }, TODAY);
  expect(expensePeriod(period)).toEqual({
    key: "personalizado",
    from: "2026-11-01",
    to: "2026-11-30",
  });
  const week = readFinanceView({ periodo: "7-dias" }, TODAY).period;
  expect(expensePeriod(week)).toBe(week);
});

test("cinquenta por página", () => {
  expect([0, 1, 50, 51].map(salePageCount)).toEqual([1, 1, 1, 2]);
});
