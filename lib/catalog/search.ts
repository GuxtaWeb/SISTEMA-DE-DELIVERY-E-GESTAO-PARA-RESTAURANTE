import { plainText } from "@/lib/utils/plain-text";

/** Junta os textos em que um produto pode ser encontrado. */
export function searchText(parts: string[]): string {
  return plainText(parts.join(" "));
}

/** Toda palavra digitada precisa começar alguma palavra do produto. */
export function matchesSearch(text: string, query: string): boolean {
  const words = text.split(" ");
  return plainText(query)
    .split(" ")
    .every((typed) => words.some((word) => word.startsWith(typed)));
}
