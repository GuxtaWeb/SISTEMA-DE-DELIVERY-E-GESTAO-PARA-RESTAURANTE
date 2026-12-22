/** Sem acento, maiúscula nem pontuação: "Açaí, 500 ml!" vira "acai 500 ml". */
export function plainText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}
