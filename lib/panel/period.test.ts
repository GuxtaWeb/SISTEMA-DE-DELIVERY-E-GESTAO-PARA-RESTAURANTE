import { describe, expect, test } from "vitest";
import { financePeriodOptions, periodTitle, readPeriod } from "./period";

const TODAY = "2026-12-24";
const read = (periodo?: string, de?: string, ate?: string) =>
  readPeriod({ periodo, de, ate }, TODAY);

describe("períodos prontos", () => {
  test.each([
    ["hoje", "2026-12-24", "2026-12-24"],
    ["ontem", "2026-12-23", "2026-12-23"],
    ["7-dias", "2026-12-18", "2026-12-24"],
    ["30-dias", "2026-11-25", "2026-12-24"],
    ["mes", "2026-12-01", "2026-12-24"],
  ])("%s vai de %s a %s", (key, from, to) => {
    expect(read(key)).toEqual({ key, from, to });
  });

  test("sem período, ou com um que não existe, vale hoje", () => {
    const today = { key: "hoje", from: TODAY, to: TODAY };
    expect(read()).toEqual(today);
    expect(read("ano")).toEqual(today);
    expect(read("toString")).toEqual(today);
  });

  test("ontem, no primeiro dia do ano, é no ano anterior", () => {
    expect(readPeriod({ periodo: "ontem" }, "2027-01-01")).toEqual({
      key: "ontem",
      from: "2026-12-31",
      to: "2026-12-31",
    });
  });
});

describe("personalizado", () => {
  test("vale com as duas datas, até no mesmo dia", () => {
    expect(read("personalizado", "2026-12-01", "2026-12-10")).toEqual({
      key: "personalizado",
      from: "2026-12-01",
      to: "2026-12-10",
    });
    expect(read("personalizado", TODAY, TODAY)).not.toHaveProperty("error");
  });

  test.each([
    ["sem data", undefined, undefined, "Escolha a data de início e a de fim."],
    ["só o início", "2026-12-01", "", "Escolha a data de início e a de fim."],
    ["31 de fevereiro", "2026-02-31", "2026-03-10", "Uma das datas não existe. Confira o dia e o mês."],
    ["texto solto", "ontem", TODAY, "Uma das datas não existe. Confira o dia e o mês."],
    ["fim antes do início", "2026-12-10", "2026-12-01", "A data de fim vem antes da de início."],
    ["fim depois de hoje", "2026-12-10", "2026-12-25", "O período vai só até hoje."],
    ["ano de dois séculos atrás", "1826-12-10", TODAY, "Uma das datas não existe. Confira o dia e o mês."],
  ])("recusa: %s", (_, de, ate, error) => {
    expect(read("personalizado", de, ate)).toMatchObject({ error });
  });

  test("o limite é de 366 dias, contando os dois", () => {
    expect(read("personalizado", "2025-12-24", TODAY)).not.toHaveProperty("error");
    expect(read("personalizado", "2025-12-23", TODAY)).toMatchObject({
      error: "O período pode ter até um ano. Escolha datas mais próximas.",
    });
  });

  test("a data recusada volta para o campo", () => {
    expect(read("personalizado", "2026-12-10", "2026-12-01")).toMatchObject({
      from: "2026-12-10",
      to: "2026-12-01",
    });
  });

  test("valor repetido no endereço não quebra", () => {
    expect(
      readPeriod({ periodo: ["hoje", "ontem"], de: ["a", "b"] }, TODAY),
    ).toEqual({ key: "hoje", from: TODAY, to: TODAY });
  });
});

describe("mês passado, só no financeiro", () => {
  const lastMonth = (today: string) =>
    readPeriod({ periodo: "mes-passado" }, today, financePeriodOptions);

  test.each([
    ["2026-12-24", "2026-11-01", "2026-11-30"],
    ["2027-01-01", "2026-12-01", "2026-12-31"],
    ["2028-03-31", "2028-02-01", "2028-02-29"],
  ])("em %s, vai de %s a %s", (today, from, to) => {
    expect(lastMonth(today)).toEqual({ key: "mes-passado", from, to });
  });

  test("tem título, e o início do painel não o conhece", () => {
    expect(periodTitle(lastMonth(TODAY))).toBe(
      "Mês passado, de 01/11/2026 a 30/11/2026",
    );
    expect(read("mes-passado")).toMatchObject({ key: "hoje" });
  });
});

test("o título diz as datas", () => {
  expect(periodTitle(read("hoje"))).toBe("Hoje, 24/12/2026");
  expect(periodTitle(read("7-dias"))).toBe("7 dias, de 18/12/2026 a 24/12/2026");
  expect(periodTitle(read("personalizado", "2026-12-01", "2026-12-10"))).toBe(
    "De 01/12/2026 a 10/12/2026",
  );
  expect(periodTitle(read("personalizado", TODAY, TODAY))).toBe("24/12/2026");
});
