import type { OptionGroup } from "@/types/catalog";

type Limits = Pick<OptionGroup, "minSelect" | "maxSelect">;

/** Quantas opções o grupo aceita, ao lado do nome dele. */
export function describeLimits({ minSelect, maxSelect }: Limits): string {
  if (minSelect === 0) return maxSelect === 1 ? "Opcional" : `Até ${maxSelect}`;
  return minSelect === maxSelect
    ? `Escolha ${minSelect}`
    : `Escolha de ${minSelect} a ${maxSelect}`;
}

export function describeMissing(missing: number): string {
  return missing === 1 ? "Falta escolher 1" : `Faltam ${missing}`;
}
