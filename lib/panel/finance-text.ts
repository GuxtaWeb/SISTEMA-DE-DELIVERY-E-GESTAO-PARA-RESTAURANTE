import { compare, share, type DayRange } from "@/lib/calculations/finance";
import { formatBRL } from "@/lib/calculations/money";
import type { Cents } from "@/types/order";
import type { ExpenseCategory } from "@/types/finance";

export const EXPENSE_CATEGORY: Record<ExpenseCategory, string> = {
  ingredients: "Ingredientes",
  packaging: "Embalagens",
  staff: "Funcionários",
  rent: "Aluguel",
  energy: "Energia",
  water: "Água",
  marketing: "Marketing",
  other: "Outros",
};

const percent = (value: number) => `${value.toLocaleString("pt-BR")}%`;

/** Null sem total: não há do que ser porcentagem. */
export function shareText(part: Cents, total: Cents): string | null {
  const value = share(part, total);
  if (value === null) return null;
  return part > 0 && value === 0 ? "menos de 0,1%" : percent(value);
}

export const signedBRL = (cents: Cents) =>
  `${cents > 0 ? "+" : ""}${formatBRL(cents)}`;

/** A variação, ou por que não há uma. */
export function changeText(current: Cents, previous: Cents): string {
  const change = compare(current, previous).percent;
  if (change === null) {
    return previous === 0 ? "antes era zero" : "antes era negativo";
  }
  return `${change > 0 ? "+" : ""}${percent(change)}`;
}

/** O dia já é local: cortado, sem passar por `Date`. */
export const dayText = (day: string) => day.split("-").reverse().join("/");

export const rangeText = ({ from, to }: DayRange) =>
  from === to ? dayText(from) : `${dayText(from)} a ${dayText(to)}`;
