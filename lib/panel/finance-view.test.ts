import { describe, expect, test } from "vitest";
import {
  chartOptions,
  comparisonOptions,
  periodKeep,
  readFinanceView,
  type FinanceQuery,
} from "./finance-view";

const TODAY = "2026-12-26";
const read = (query: FinanceQuery, today = TODAY) =>
  readFinanceView(query, today);
const custom = (de: string, ate: string, extra: FinanceQuery = {}) =>
  read({ periodo: "personalizado", de, ate, ...extra });

describe("período anterior", () => {
  test.each([
    ["hoje", "2026-12-25", "2026-12-25"],
    ["ontem", "2026-12-24", "2026-12-24"],
    ["7-dias", "2026-12-13", "2026-12-19"],
    ["mes", "2026-11-01", "2026-11-26"],
    // Mês completo com mês completo: 30 dias contra 31.
    ["mes-passado", "2026-10-01", "2026-10-31"],
  ])("%s compara com %s a %s", (periodo, from, to) => {
    expect(read({ periodo }).comparison).toEqual({ from, to, isChosen: false });
  });

  test("no dia 31, este mês compara com o mês anterior inteiro", () => {
    expect(read({ periodo: "mes" }, "2027-03-31").comparison).toMatchObject({
      from: "2027-02-01",
      to: "2027-02-28",
    });
  });

  test("datas digitadas: mês completo vira mês; o resto, os mesmos dias antes", () => {
    expect(custom("2026-11-01", "2026-11-30").comparison).toMatchObject({
      from: "2026-10-01",
      to: "2026-10-31",
    });
    expect(custom("2026-12-01", "2026-12-10").comparison).toMatchObject({
      from: "2026-11-21",
      to: "2026-11-30",
    });
  });

  test("período recusado não tem comparação", () => {
    const view = custom("2026-12-10", "2026-12-01");
    expect(view.period.error).toBeDefined();
    expect(view.comparison).toBeNull();
  });
});

describe("outras datas", () => {
  const chosen = (comparar_de?: string, comparar_ate?: string) =>
    read({ periodo: "mes", comparar: "datas", comparar_de, comparar_ate })
      .comparison;

  test("valem as escolhidas; sem nenhuma, começa no período anterior", () => {
    expect(chosen("2025-12-01", "2025-12-31")).toEqual({
      from: "2025-12-01",
      to: "2025-12-31",
      isChosen: true,
    });
    expect(chosen()).toEqual({
      from: "2026-11-01",
      to: "2026-11-26",
      isChosen: true,
    });
  });

  test.each([
    ["só uma", "2025-12-01", "", "Escolha a data de início e a de fim."],
    ["invertidas", "2025-12-31", "2025-12-01", "A data de fim vem antes da de início."],
    ["no futuro", "2026-12-01", "2026-12-27", "O período vai só até hoje."],
    ["longas demais", "2024-01-01", "2025-12-31", "O período pode ter até um ano. Escolha datas mais próximas."],
    ["que não existem", "x", "2025-12-31", "Uma das datas não existe. Confira o dia e o mês."],
  ])("recusa datas: %s", (_, from, to, error) => {
    expect(chosen(from, to)).toEqual({ from, to, isChosen: true, error });
  });
});

describe("passo do gráfico", () => {
  test("por dia até 62 dias; com 63, some da escolha e vira mês", () => {
    const fits = custom("2026-10-01", "2026-12-01", { por: "dia" });
    const long = custom("2026-09-30", "2026-12-01", { por: "dia" });

    expect(fits).toMatchObject({ step: "day", hasDaily: true });
    expect(long).toMatchObject({ step: "month", hasDaily: false });
    expect(chartOptions(long).map(({ label }) => label)).toEqual([
      "Por semana",
      "Por mês",
    ]);
  });

  test("o pedido vale; um que não existe, não", () => {
    expect(read({ por: "semana" }).step).toBe("week");
    expect(read({ por: "mes" }).step).toBe("month");
    expect(read({ por: "hora" }).step).toBe("day");
  });
});

test("sem período, ou com um que não existe, vale este mês", () => {
  const month = { key: "mes", from: "2026-12-01", to: TODAY };
  expect(read({}).period).toEqual(month);
  expect(read({ periodo: "ano" }).period).toEqual(month);
});

test("cada escolha guarda as outras no endereço", () => {
  const view = custom("2026-12-01", "2026-12-10", {
    comparar: "datas",
    comparar_de: "2025-12-01",
    comparar_ate: "2025-12-10",
    por: "semana",
  });

  expect(periodKeep(view)).toEqual({
    comparar: "datas",
    comparar_de: "2025-12-01",
    comparar_ate: "2025-12-10",
    por: "semana",
  });
  expect(comparisonOptions(view)[0]).toEqual({
    label: "Período anterior",
    href: "/admin/financeiro?periodo=personalizado&de=2026-12-01&ate=2026-12-10&por=semana",
    isCurrent: false,
  });
  const month = chartOptions(view).find(({ label }) => label === "Por mês")!;
  expect(month.href).toContain("comparar_de=2025-12-01");
  expect(month.href).toMatch(/por=mes$/);
});
