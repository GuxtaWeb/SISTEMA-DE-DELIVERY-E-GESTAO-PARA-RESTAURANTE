import type { Cents } from "@/types/order";
import { formatBRL, parseBRL } from "./money";

/**
 * Vazio é null. Texto que não é valor é NaN, para o Zod recusar: como null, ele
 * apagaria uma promoção sem ninguém pedir.
 */
export function readMoney(typed: string): Cents | null {
  if (typed.trim() === "") return null;
  return parseBRL(typed) ?? Number.NaN;
}

export function moneyText(value: Cents | null): string {
  return value === null || Number.isNaN(value) ? "" : formatBRL(value);
}
