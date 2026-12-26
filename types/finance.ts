import type { FinanceSums } from "@/lib/calculations/finance";
import type { Cents } from "./order";
import type { PaymentMethod } from "./restaurant";

export type ExpenseCategory =
  | "ingredients"
  | "packaging"
  | "staff"
  | "rent"
  | "energy"
  | "water"
  | "marketing"
  | "other";

export type FinanceStep = "day" | "week" | "month";

export type FinancePoint = {
  /** O dia, a segunda-feira da semana ou o mês ("2026-12"). */
  at: string;
  orders: number;
  grossCents: Cents;
  discountCents: Cents;
  deliveryFeeCents: Cents;
  expenseCents: Cents;
};

/** O que `financial_summary` devolve: só somas. */
export type FinancialSummary = FinanceSums & {
  points: FinancePoint[];
  /** O que os clientes pagaram, com a taxa de entrega. */
  payments: { method: PaymentMethod; orders: number; totalCents: Cents }[];
  categories: { category: ExpenseCategory; amountCents: Cents }[];
};
