import { nextDay, startOfDay } from "@/lib/orders/day";
import type { Cents, OrderStatus } from "@/types/order";

/* As contas do financeiro. O banco soma; o que se deriva das somas sai daqui. */

/** Dias "AAAA-MM-DD". Os dois contam. */
export type DayRange = { from: string; to: string };

export type FinanceOrder = {
  status: OrderStatus;
  completedAt: string | null;
  cancelledAt: string | null;
  subtotalCents: Cents;
  discountCents: Cents;
  deliveryFeeCents: Cents;
};

export type FinanceExpense = { amountCents: Cents; spentOn: string };

export type FinanceSums = {
  completedOrders: number;
  cancelledOrders: number;
  grossCents: Cents;
  discountCents: Cents;
  deliveryFeeCents: Cents;
  expenseCents: Cents;
};

export type FinanceReport = FinanceSums & {
  salesCents: Cents;
  /** Null quando não houve venda. */
  averageTicketCents: Cents | null;
  operatingResultCents: Cents;
};

export type Comparison = {
  differenceCents: Cents;
  /** Uma casa. Null quando o anterior é zero ou negativo. */
  percent: number | null;
};

/** A mesma conta de `financial_summary`, para uma conferir a outra. */
export function sumFinance({
  orders,
  expenses,
  period,
  timeZone,
}: {
  orders: FinanceOrder[];
  expenses: FinanceExpense[];
  period: DayRange;
  timeZone: string;
}): FinanceSums {
  const startsAt = startOfDay(period.from, timeZone).getTime();
  const endsAt = startOfDay(nextDay(period.to), timeZone).getTime();
  const inPeriod = (instant: string | null) => {
    if (instant === null) return false;
    const time = Date.parse(instant);
    return time >= startsAt && time < endsAt;
  };

  const sums: FinanceSums = {
    completedOrders: 0,
    cancelledOrders: 0,
    grossCents: 0,
    discountCents: 0,
    deliveryFeeCents: 0,
    expenseCents: 0,
  };

  for (const order of orders) {
    if (order.status === "completed" && inPeriod(order.completedAt)) {
      sums.completedOrders += 1;
      sums.grossCents += order.subtotalCents;
      sums.discountCents += order.discountCents;
      sums.deliveryFeeCents += order.deliveryFeeCents;
    } else if (order.status === "cancelled" && inPeriod(order.cancelledAt)) {
      sums.cancelledOrders += 1;
    }
  }

  // `spentOn` é um dia, sem hora: comparar o texto dispensa o fuso.
  for (const { amountCents, spentOn } of expenses) {
    if (spentOn >= period.from && spentOn <= period.to) {
      sums.expenseCents += amountCents;
    }
  }

  return sums;
}

export function financeReport(sums: FinanceSums): FinanceReport {
  const salesCents = sums.grossCents - sums.discountCents;

  return {
    ...sums,
    salesCents,
    averageTicketCents: sums.completedOrders
      ? divideHalfUp(salesCents, sums.completedOrders)
      : null,
    operatingResultCents:
      salesCents + sums.deliveryFeeCents - sums.expenseCents,
  };
}

/** Pelo resto, para não passar por uma divisão com vírgula. */
function divideHalfUp(dividend: number, divisor: number): number {
  const remainder = dividend % divisor;
  const quotient = (dividend - remainder) / divisor;
  return remainder * 2 >= divisor ? quotient + 1 : quotient;
}

/** Quantos dias tem o período, contando os dois. */
export const countDays = ({ from, to }: DayRange): number =>
  (Date.parse(to) - Date.parse(from)) / 86_400_000 + 1;

/** A mesma quantidade de dias, logo antes. */
export const previousDays = (range: DayRange): DayRange => ({
  from: nextDay(range.from, -countDays(range)),
  to: nextDay(range.from, -1),
});

/**
 * Os mesmos dias do mês anterior, para um período que começa no dia 1 e não sai
 * do mês. Mês completo vira o mês anterior completo.
 */
export function previousMonth({ from, to }: DayRange): DayRange {
  const lastDay = nextDay(from, -1);
  const month = lastDay.slice(0, 8);
  const sameDay = `${month}${to.slice(8)}`;
  const wholeMonth = nextDay(to).endsWith("-01");

  return {
    from: `${month}01`,
    to: wholeMonth || sameDay > lastDay ? lastDay : sameDay,
  };
}

export function compare(current: Cents, previous: Cents): Comparison {
  const differenceCents = current - previous;
  if (previous <= 0) return { differenceCents, percent: null };

  // Arredonda o tamanho e só depois põe o sinal: queda e alta ficam iguais.
  const tenths = Math.round((Math.abs(differenceCents) * 1000) / previous);
  const percent = tenths / 10;

  return {
    differenceCents,
    percent: differenceCents < 0 && tenths > 0 ? -percent : percent,
  };
}

/** Quanto a parte é do total, em porcentagem com uma casa. Null sem total. */
export function share(part: Cents, total: Cents): number | null {
  return total > 0 ? Math.round((part * 1000) / total) / 10 : null;
}
