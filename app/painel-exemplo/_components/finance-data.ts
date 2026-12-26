import {
  financeReport,
  previousDays,
  previousMonth,
  type DayRange,
} from "@/lib/calculations/finance";
import { nextDay } from "@/lib/orders/day";
import type {
  ExpenseCategory,
  FinancialSummary,
  FinancePoint,
  FinanceStep,
} from "@/types/finance";
import type { SalesSummary } from "@/types/sales";

/* Números inventados, mas que fecham: pontos, categorias e pagamentos somam os totais. */

export const FINANCE_CASES = {
  normal: "Mês normal",
  quiet: "Sem venda, com despesa",
  nothing: "Sem venda e sem despesa",
  negative: "Resultado negativo",
  large: "Valores grandes e nomes longos",
};

export type FinanceCase = keyof typeof FINANCE_CASES;

const CATEGORIES: ExpenseCategory[] = [
  "ingredients",
  "ingredients",
  "staff",
  "packaging",
  "rent",
  "energy",
  "water",
  "marketing",
  "other",
];

const sum = <T>(items: T[], read: (item: T) => number) =>
  items.reduce((total, item) => total + read(item), 0);

/** A segunda-feira da semana do dia. */
const monday = (day: string) =>
  nextDay(day, -((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7));

const KEY: Record<FinanceStep, (day: string) => string> = {
  day: (day) => day,
  week: monday,
  month: (day) => day.slice(0, 7),
};

function summarize(
  { from, to }: DayRange,
  step: FinanceStep,
  { sales, expenses }: { sales: number; expenses: number },
): FinancialSummary {
  const days: FinancePoint[] = [];
  const spent = new Map<ExpenseCategory, number>();

  for (let at = from, i = 0; at <= to; at = nextDay(at), i++) {
    const orders = sales ? 4 + ((i * 7) % 9) : 0;
    // Uma despesa a cada três dias, passando pelas categorias.
    const expenseCents =
      i % 3 === 0 ? Math.round(expenses * (9000 + ((i * 53) % 40) * 500)) : 0;
    if (expenseCents) {
      const category = CATEGORIES[(i / 3) % CATEGORIES.length];
      spent.set(category, (spent.get(category) ?? 0) + expenseCents);
    }
    days.push({
      at,
      orders,
      grossCents: Math.round(orders * sales * (4200 + ((i * 13) % 11) * 100)),
      discountCents: orders ? Math.round(sales * (i % 4) * 350) : 0,
      deliveryFeeCents: Math.round(orders * sales * 600),
      expenseCents,
    });
  }

  const groups = new Map<string, FinancePoint>();
  for (const day of days) {
    const at = KEY[step](day.at);
    const group = groups.get(at);
    if (!group) groups.set(at, { ...day, at });
    else {
      group.orders += day.orders;
      group.grossCents += day.grossCents;
      group.discountCents += day.discountCents;
      group.deliveryFeeCents += day.deliveryFeeCents;
      group.expenseCents += day.expenseCents;
    }
  }

  const totals = {
    completedOrders: sum(days, (day) => day.orders),
    cancelledOrders: sales ? 3 : 0,
    grossCents: sum(days, (day) => day.grossCents),
    discountCents: sum(days, (day) => day.discountCents),
    deliveryFeeCents: sum(days, (day) => day.deliveryFeeCents),
    expenseCents: sum(days, (day) => day.expenseCents),
  };

  // O dinheiro fica com o resto, para a soma fechar no centavo.
  const paid =
    totals.grossCents - totals.discountCents + totals.deliveryFeeCents;
  const pix = {
    method: "pix" as const,
    orders: Math.floor(totals.completedOrders * 0.55),
    totalCents: Math.floor(paid * 0.58),
  };
  const card = {
    method: "card" as const,
    orders: Math.floor(totals.completedOrders * 0.3),
    totalCents: Math.floor(paid * 0.29),
  };
  const cash = {
    method: "cash" as const,
    orders: totals.completedOrders - pix.orders - card.orders,
    totalCents: paid - pix.totalCents - card.totalCents,
  };

  return {
    ...totals,
    points: [...groups.values()],
    payments: totals.completedOrders ? [pix, card, cash] : [],
    categories: [...spent].map(([category, amountCents]) => ({
      category,
      amountCents,
    })),
  };
}

/** Por quantidade, como o banco devolve. O último é quase nada do total. */
const PRODUCTS = [
  { name: "Refrigerante lata", quantity: 214, part: 0.08 },
  { name: "X-salada", quantity: 168, part: 0.31 },
  { name: "Feijoada da casa", quantity: 97, part: 0.27 },
  { name: "Suco natural", quantity: 80, part: 0.06 },
  { name: "Suco natural", quantity: 41, part: 0.04 },
  { name: "Sachê extra", quantity: 6, part: 0.0002 },
];

const LONG_NAME =
  "Combo família da casa com costela na brasa, mandioca, farofa e refrigerante de dois litros";

export function financeExample(kind: FinanceCase, step: FinanceStep) {
  // Por mês pede mais tempo, para haver o que comparar entre as barras.
  const isByMonth = step === "month";
  const range = {
    from: isByMonth ? "2026-07-01" : "2026-12-01",
    to: "2026-12-26",
  };
  const previousRange = isByMonth ? previousDays(range) : previousMonth(range);

  const scale = kind === "large" ? 1000 : 1;
  const now = {
    sales: kind === "quiet" || kind === "nothing" ? 0 : scale,
    expenses: kind === "nothing" ? 0 : kind === "negative" ? 14 : scale,
  };
  // Diferente do atual, para a comparação ter o que mostrar.
  const before =
    kind === "nothing"
      ? { sales: 0, expenses: 0 }
      : { sales: scale * 0.8, expenses: scale * 1.1 };

  const summary = summarize(range, step, now);
  const { salesCents } = financeReport(summary);
  const topProducts: SalesSummary["topProducts"] = salesCents
    ? PRODUCTS.map(({ name, quantity, part }, position) => ({
        name: kind === "large" && position < 2 ? LONG_NAME : name,
        quantity: quantity * scale,
        salesCents: Math.floor(salesCents * part),
      }))
    : [];

  return {
    current: { range, sums: summary },
    previous: {
      range: previousRange,
      sums: summarize(previousRange, step, before),
    },
    summary,
    salesCents,
    topProducts,
  };
}
