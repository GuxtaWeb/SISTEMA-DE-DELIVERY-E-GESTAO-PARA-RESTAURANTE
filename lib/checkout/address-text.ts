import { maskCep } from "@/lib/utils/masks";
import type { Address } from "@/types/checkout";

/** O endereço em linhas, como numa etiqueta. Pula o que estiver vazio. */
export function describeAddress({
  street,
  number,
  complement,
  neighborhood,
  cep,
  reference,
}: Address): string[] {
  return [
    [street, number, complement],
    [neighborhood, maskCep(cep)],
    [reference],
  ]
    .map((parts) => parts.filter((part) => part.trim() !== "").join(", "))
    .filter((line) => line !== "");
}
