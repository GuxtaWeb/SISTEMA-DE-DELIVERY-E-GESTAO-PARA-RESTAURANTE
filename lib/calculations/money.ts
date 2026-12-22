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

/** Entende "100", "100,50" e "R$ 1.000,00". Null quando não é um valor. */
export function parseBRL(typed: string): Cents | null {
  const text = typed.replace(/[^\d.,-]/g, "");
  const match = WITH_THOUSANDS.exec(text) ?? PLAIN.exec(text);
  if (!match) return null;

  const [, reais, cents = ""] = match;
  return Number(reais.replaceAll(".", "")) * 100 + Number(cents.padEnd(2, "0"));
}
