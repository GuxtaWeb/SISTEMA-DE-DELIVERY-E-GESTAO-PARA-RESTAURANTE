import { expect, test } from "vitest";
import { financeReport } from "@/lib/calculations/finance";
import type { FinancePoint, FinanceStep } from "@/types/finance";
import {
  FINANCE_CASES,
  financeExample,
  type FinanceCase,
} from "./finance-data";

const cases = Object.keys(FINANCE_CASES) as FinanceCase[];
const steps: FinanceStep[] = ["day", "week", "month"];

test.each(cases)("o caso %s fecha nos três passos", (kind) => {
  for (const step of steps) {
    const { summary } = financeExample(kind, step);
    const total = (key: Exclude<keyof FinancePoint, "at">) =>
      summary.points.reduce((sum, point) => sum + point[key], 0);
    const { salesCents } = financeReport(summary);

    expect(total("orders")).toBe(summary.completedOrders);
    expect(total("grossCents")).toBe(summary.grossCents);
    expect(total("discountCents")).toBe(summary.discountCents);
    expect(total("deliveryFeeCents")).toBe(summary.deliveryFeeCents);
    expect(total("expenseCents")).toBe(summary.expenseCents);
    expect(summary.categories.reduce((sum, c) => sum + c.amountCents, 0)).toBe(
      summary.expenseCents,
    );
    expect(summary.payments.reduce((sum, p) => sum + p.totalCents, 0)).toBe(
      salesCents + summary.deliveryFeeCents,
    );
    expect(summary.payments.reduce((sum, p) => sum + p.orders, 0)).toBe(
      summary.completedOrders,
    );
  }
});

test("o período anterior é outro, em centavos inteiros", () => {
  for (const step of steps) {
    const { current, previous } = financeExample("normal", step);

    expect(previous.sums.grossCents).toBeLessThan(current.sums.grossCents);
    expect(previous.sums.expenseCents).not.toBe(current.sums.expenseCents);
    for (const value of Object.values(previous.sums)) {
      if (typeof value === "number") expect(value % 1).toBe(0);
    }
  }
});

test("cada caso mostra o que o nome diz", () => {
  const result = (kind: FinanceCase) =>
    financeReport(financeExample(kind, "day").summary);

  expect(result("normal").operatingResultCents).toBeGreaterThan(0);
  expect(result("negative").operatingResultCents).toBeLessThan(0);
  expect(result("quiet")).toMatchObject({ completedOrders: 0 });
  expect(result("quiet").expenseCents).toBeGreaterThan(0);
  expect(result("nothing")).toMatchObject({
    completedOrders: 0,
    expenseCents: 0,
  });
});
