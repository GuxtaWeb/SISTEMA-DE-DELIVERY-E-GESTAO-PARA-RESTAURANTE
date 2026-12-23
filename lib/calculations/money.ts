import type { Cents } from "@/types/order";

const brl = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

export function formatBRL(cents: Cents): string {
  return brl.format(cents / 100);
}

const PLAIN = /^(\d+)(?:[.,](\d{1,2}))?$/;
const WITH_THOUSANDS = /^(\d{1,3}(?:\.\d{3})+)(?:,(\d{1,2}))?$/;

/** Só o "R$" e o "reais" podem cercar o número: apagar o resto inventa valor. */
const AMOUNT = /^(?:r\$\s*)?([\d.,]+)(?:\s*(?:reais|real))?$/i;
/** Mantém os centavos dentro do que o JavaScript conta com exatidão. */
const MAX_DIGITS = 7;

/** Entende "100", "100,50" e "R$ 1.000,00". Null quando não é um valor. */
export function parseBRL(typed: string): Cents | null {
  const text = AMOUNT.exec(typed.trim())?.[1] ?? "";
  const match = WITH_THOUSANDS.exec(text) ?? PLAIN.exec(text);
  if (!match) return null;

  const [, grouped, cents = ""] = match;
  const reais = grouped.replaceAll(".", "");
  if (reais.length > MAX_DIGITS) return null;

  return Number(reais) * 100 + Number(cents.padEnd(2, "0"));
}
