import { describe, expect, test } from "vitest";
import {
  compare,
  financeReport,
  previousDays,
  previousMonth,
  share,
  sumFinance,
  type DayRange,
  type FinanceExpense,
  type FinanceOrder,
  type FinanceSums,
} from "./finance";

const SAO_PAULO = "America/Sao_Paulo";

const order = (changes: Partial<FinanceOrder> = {}): FinanceOrder => ({
  status: "completed",
  completedAt: "2026-12-24T15:00:00Z",
  cancelledAt: null,
  subtotalCents: 7000,
  discountCents: 1000,
  deliveryFeeCents: 800,
  ...changes,
});

const range = (from: string, to = from): DayRange => ({ from, to });

const sum = (
  orders: FinanceOrder[],
  expenses: FinanceExpense[] = [],
  period = range("2026-12-24"),
  timeZone = SAO_PAULO,
) => sumFinance({ orders, expenses, period, timeZone });

const empty: FinanceSums = {
  completedOrders: 0,
  cancelledOrders: 0,
  grossCents: 0,
  discountCents: 0,
  deliveryFeeCents: 0,
  expenseCents: 0,
};

/** Quantos dos instantes caem no período. */
const counted = (
  instants: string[],
  period: DayRange,
  timeZone = SAO_PAULO,
) =>
  sum(
    instants.map((completedAt) => order({ completedAt })),
    [],
    period,
    timeZone,
  ).completedOrders;

describe("somas e indicadores", () => {
  test("reproduz o exemplo da arquitetura", () => {
    const sums = sum(
      [order()],
      [{ amountCents: 2500, spentOn: "2026-12-24" }],
    );
    expect(financeReport(sums)).toEqual({
      completedOrders: 1,
      cancelledOrders: 0,
      grossCents: 7000,
      discountCents: 1000,
      deliveryFeeCents: 800,
      expenseCents: 2500,
      salesCents: 6000,
      averageTicketCents: 6000,
      operatingResultCents: 4300,
    });
  });

  test("período vazio zera tudo e não tem ticket médio", () => {
    expect(financeReport(sum([]))).toEqual({
      ...empty,
      salesCents: 0,
      averageTicketCents: null,
      operatingResultCents: 0,
    });
  });

  test("pedido não concluído não conta dinheiro", () => {
    const statuses = [
      "pending",
      "confirmed",
      "preparing",
      "ready",
      "out",
    ] as const;
    // Com data de conclusão de propósito: quem manda é a situação.
    expect(sum(statuses.map((status) => order({ status })))).toEqual(empty);
  });

  test("cancelado é só contado, pela data do cancelamento", () => {
    const cancelled = (cancelledAt: string | null) =>
      order({ status: "cancelled", cancelledAt });
    const orders = [
      cancelled("2026-12-24T15:00:00Z"),
      cancelled("2026-12-23T15:00:00Z"),
      cancelled(null),
      // A data sozinha não basta: quem manda é a situação.
      order({ status: "pending", cancelledAt: "2026-12-24T15:00:00Z" }),
    ];
    expect(sum(orders)).toEqual({ ...empty, cancelledOrders: 1 });
  });

  test("despesa conta pelo dia, com os dois limites", () => {
    const expenses = [
      "2026-11-30",
      "2026-12-01",
      "2026-12-31",
      "2027-01-01",
    ].map((spentOn, index) => ({ amountCents: 10 ** index, spentOn }));
    const sums = sum([], expenses, range("2026-12-01", "2026-12-31"));
    expect(sums.expenseCents).toBe(110);
  });

  test("resultado pode ser negativo", () => {
    const sums = sum(
      [order()],
      [{ amountCents: 10_000, spentOn: "2026-12-24" }],
    );
    expect(financeReport(sums).operatingResultCents).toBe(-3200);
  });

  test("soma valores grandes sem perder centavo", () => {
    const big = order({
      subtotalCents: 2_147_483_647,
      discountCents: 1,
      deliveryFeeCents: 2_147_483_647,
    });
    const report = financeReport(sum(Array.from({ length: 1000 }, () => big)));
    expect(report.salesCents).toBe(2_147_483_646_000);
    expect(report.averageTicketCents).toBe(2_147_483_646);
    expect(report.operatingResultCents).toBe(4_294_967_293_000);
  });

  test.each([
    [10_000, 3, 3333],
    [20_000, 3, 6667],
    [10_001, 2, 5001],
    [5, 2, 3],
    [Number.MAX_SAFE_INTEGER, 2, 4_503_599_627_370_496],
  ])("ticket de %i em %i vendas é %i", (grossCents, completedOrders, ticket) => {
    const report = financeReport({ ...empty, grossCents, completedOrders });
    expect(report.averageTicketCents).toBe(ticket);
  });
});

describe("corte do dia no fuso do restaurante", () => {
  test("vira à meia-noite de São Paulo, não à do UTC", () => {
    const instants = ["2026-12-25T02:59:59.999Z", "2026-12-25T03:00:00Z"];
    expect(counted(instants.slice(0, 1), range("2026-12-24"))).toBe(1);
    expect(counted(instants.slice(1), range("2026-12-24"))).toBe(0);
    expect(counted(instants, range("2026-12-25"))).toBe(1);
  });

  test("entende os microssegundos que o Postgres manda", () => {
    const instants = [
      "2026-12-25T02:59:59.999999+00:00",
      "2026-12-25T03:00:00.000001+00:00",
    ];
    expect(counted(instants.slice(0, 1), range("2026-12-24"))).toBe(1);
    expect(counted(instants.slice(1), range("2026-12-25"))).toBe(1);
    expect(counted(instants, range("2026-12-24"))).toBe(1);
  });

  test("segue outro fuso", () => {
    const instants = ["2026-12-24T18:29:59Z", "2026-12-24T18:30:00Z"];
    expect(counted(instants, range("2026-12-25"), "Asia/Kolkata")).toBe(1);
    expect(counted(instants, range("2026-12-24"), "Asia/Kolkata")).toBe(1);
  });

  test("respeita o dia de 23 horas do horário de verão", () => {
    const instants = [
      "2018-11-04T02:59:59.999Z",
      "2018-11-04T03:00:00Z",
      "2018-11-05T01:59:59.999Z",
      "2018-11-05T02:00:00Z",
    ];
    expect(counted(instants, range("2018-11-04"))).toBe(2);
    expect(counted(instants, range("2018-11-03"))).toBe(1);
    expect(counted(instants, range("2018-11-05"))).toBe(1);
  });
});

describe("período anterior", () => {
  test.each([
    [range("2026-12-24"), range("2026-12-23")],
    [range("2026-12-20", "2026-12-26"), range("2026-12-13", "2026-12-19")],
    [range("2027-01-01", "2027-01-02"), range("2026-12-30", "2026-12-31")],
    [range("2028-03-01"), range("2028-02-29")],
    [range("2026-03-01", "2026-03-31"), range("2026-01-29", "2026-02-28")],
  ])("mesma quantidade de dias antes de %o", (period, previous) => {
    expect(previousDays(period)).toEqual(previous);
  });

  test.each([
    ["2026-12-01", "2026-12-26", "2026-11-01", "2026-11-26"],
    ["2027-01-01", "2027-01-15", "2026-12-01", "2026-12-15"],
    ["2026-02-01", "2026-02-28", "2026-01-01", "2026-01-31"],
    ["2026-04-01", "2026-04-30", "2026-03-01", "2026-03-31"],
    ["2026-12-01", "2026-12-31", "2026-11-01", "2026-11-30"],
    ["2026-03-01", "2026-03-30", "2026-02-01", "2026-02-28"],
    ["2028-03-01", "2028-03-29", "2028-02-01", "2028-02-29"],
    ["2028-02-01", "2028-02-28", "2028-01-01", "2028-01-28"],
    ["2028-02-01", "2028-02-29", "2028-01-01", "2028-01-31"],
  ])("mês anterior a %s..%s é %s..%s", (from, to, start, end) => {
    expect(previousMonth({ from, to })).toEqual(range(start, end));
  });
});

describe("comparação", () => {
  test.each([
    [1125, 1000, 125, 12.5],
    [875, 1000, -125, -12.5],
    [1000, 1000, 0, 0],
    [0, 1000, -1000, -100],
    [2001, 2000, 1, 0.1],
    [1999, 2000, -1, -0.1],
    [4, 3, 1, 33.3],
    [999_999, 1_000_000, -1, 0],
  ])("de %i contra %i", (current, previous, differenceCents, percent) => {
    // `toEqual` separa 0 de -0.
    expect(compare(current, previous)).toEqual({ differenceCents, percent });
  });

  test.each([
    [500, 0, 500],
    [0, 0, 0],
    [500, -200, 700],
    [-500, -200, -300],
  ])(
    "sem base, %i contra %i só tem a diferença",
    (current, previous, differenceCents) => {
      expect(compare(current, previous)).toEqual({
        differenceCents,
        percent: null,
      });
    },
  );
});

test.each([
  [1, 3, 33.3],
  [2, 3, 66.7],
  [5000, 5000, 100],
  [0, 5000, 0],
  [1, 1_000_000, 0],
  [0, 0, null],
  [10, -5, null],
])("a parte %i de %i é %s por cento", (part, total, percent) => {
  expect(share(part, total)).toBe(percent);
});
