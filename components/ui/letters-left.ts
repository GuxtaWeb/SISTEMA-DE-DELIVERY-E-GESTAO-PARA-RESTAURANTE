/** Quantas letras faltam, só quando o limite está perto. */
export function lettersLeft(length: number, maxLength?: number) {
  if (maxLength === undefined) return null;
  const count = Math.max(0, maxLength - length);
  if (count > Math.max(20, Math.round(maxLength / 10))) return null;

  const text =
    count === 0
      ? "Chegou no limite"
      : count === 1
        ? "Falta 1 letra"
        : `Faltam ${count} letras`;
  return { count, text };
}
