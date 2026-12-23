import type { Cents } from "@/types/order";

const NOTES: Cents[] = [1000, 5000, 10000];

/** Valores que alguém entregaria para pagar o total: "60", "100", "200". */
export function suggestChange(totalCents: Cents): Cents[] {
  const above = NOTES.map(
    (note) => (Math.floor(totalCents / note) + 1) * note,
  );
  return [...new Set(above)];
}
