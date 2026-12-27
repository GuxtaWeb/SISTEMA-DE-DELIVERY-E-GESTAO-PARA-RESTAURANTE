import type { FinanceSums } from "@/lib/calculations/finance";
import type { Cents, OrderFulfillment, PaymentStatus } from "./order";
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

export type Expense = {
  id: string;
  name: string;
  category: ExpenseCategory;
  amountCents: Cents;
  /** O dia do gasto, "AAAA-MM-DD". */
  spentOn: string;
  description: string | null;
};

/** Como o formulário a guarda. No valor, NaN é o que não deu para entender. */
export type ExpenseForm = {
  name: string;
  category: ExpenseCategory | null;
  amountCents: Cents | null;
  spentOn: string;
  description: string;
};

/** Uma venda nos relatórios. Sem o cliente: o arquivo sai do sistema. */
export type SoldOrder = {
  id: string;
  number: number;
  completedAt: string;
  fulfillment: OrderFulfillment;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  grossCents: Cents;
  discountCents: Cents;
  deliveryFeeCents: Cents;
  totalCents: Cents;
};
