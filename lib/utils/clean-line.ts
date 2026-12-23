/**
 * Como o texto de uma linha chega ao banco: o Postgres recusa o caractere nulo e
 * a metade de um emoji.
 */
export function cleanLine(typed: string): string {
  return typed.replace(/\p{Cc}+/gu, " ").toWellFormed().trim();
}
