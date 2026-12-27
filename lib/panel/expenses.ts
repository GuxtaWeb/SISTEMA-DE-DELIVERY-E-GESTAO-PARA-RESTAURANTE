import { expenseCategories } from "@/lib/validations/expense";
import { countText } from "@/lib/utils/count";
import type { Expense, ExpenseCategory, ExpenseForm } from "@/types/finance";
import { readPeriod, type Period } from "./period";

export const EXPENSES_PATH = "/admin/despesas";
export const EXPENSES_PER_PAGE = 50;
const PAGE_MAX = 100_000;

export type ExpenseFilter = {
  period: Period;
  /** Nulo são todas. */
  category: ExpenseCategory | null;
  page: number;
};

export type ExpenseQuery = Record<string, string | string[] | undefined>;

/** O filtro do endereço. Sem período é este mês; o que for estranho não filtra. */
export function readExpenseFilter(
  query: ExpenseQuery,
  today: string,
): ExpenseFilter {
  const { periodo = "mes", de, ate, categoria, pagina } = query;
  const page =
    typeof pagina === "string" && /^\d{1,6}$/.test(pagina) ? Number(pagina) : 1;

  return {
    period: readPeriod({ periodo, de, ate }, today),
    category: expenseCategories.find((each) => each === categoria) ?? null,
    page: Math.min(Math.max(page, 1), PAGE_MAX),
  };
}

/** O endereço de `path` com o filtro. */
export function expensesHref(
  path: string,
  { period: { key, from, to }, category, page }: ExpenseFilter,
): string {
  const query = new URLSearchParams();
  if (key !== "mes") query.set("periodo", key);
  if (key === "personalizado") {
    if (from) query.set("de", from);
    if (to) query.set("ate", to);
  }
  if (category) query.set("categoria", category);
  if (page > 1) query.set("pagina", String(page));
  return query.size > 0 ? `${path}?${query}` : path;
}

export const expensePageCount = (count: number) =>
  Math.max(1, Math.ceil(count / EXPENSES_PER_PAGE));

export const expenseCountText = (count: number) =>
  count === 1 ? "1 despesa" : `${countText(count)} despesas`;

export const newExpenseForm = (today: string): ExpenseForm => ({
  name: "",
  category: null,
  amountCents: null,
  spentOn: today,
  description: "",
});

export const expenseFormOf = ({
  name,
  category,
  amountCents,
  spentOn,
  description,
}: Expense): ExpenseForm => ({
  name,
  category,
  amountCents,
  spentOn,
  description: description ?? "",
});
