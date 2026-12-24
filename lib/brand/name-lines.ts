import { titleWidth } from "@/lib/scenes/title-width";

/*
 * O nome do restaurante, dividido em linhas equilibradas. As medidas são em
 * vezes o corpo da fonte, as de titleWidth.
 */

type Options = {
  /** Até esta largura, não precisa de mais uma linha. */
  fits?: number;
  maxLines?: number;
  /** Palavra mais larga que isto é partida com hífen. */
  maxWord?: number;
};

/** `glued` é a continuação da palavra do pedaço anterior. */
type Piece = { text: string; glued: boolean };

export function nameLines(
  name: string,
  { fits = 7, maxLines = 3, maxWord = 12 }: Options = {},
): string[] {
  const pieces = name
    .normalize("NFC")
    .split(/\s+/)
    .filter(Boolean)
    .flatMap((word) => cut(word, maxWord));

  let lines: string[] = [];
  for (let count = 1; count <= Math.min(maxLines, pieces.length); count++) {
    lines = balance(pieces, count);
    if (widest(lines) <= fits) break;
  }
  return lines;
}

function cut(word: string, maxWord: number): Piece[] {
  const letters = [...word];
  const count = Math.ceil(titleWidth(word) / maxWord);
  const length = Math.ceil(letters.length / count);
  return Array.from({ length: count }, (_, index) => {
    const part = letters.slice(index * length, (index + 1) * length).join("");
    const isLast = index === count - 1;
    return { text: isLast ? part : `${part}-`, glued: index > 0 };
  });
}

/** A divisão em até `count` linhas com a linha mais larga mais estreita. */
function balance(pieces: Piece[], count: number): string[] {
  if (count === 1) return [join(pieces)];

  let best = [join(pieces)];
  for (let end = pieces.length - 1; end > 0; end--) {
    const rest = balance(pieces.slice(end), count - 1);
    const lines = [join(pieces.slice(0, end)), ...rest];
    if (widest(lines) < widest(best)) best = lines;
  }
  return best;
}

function join(pieces: Piece[]): string {
  return pieces.reduce(
    (line, { text, glued }) =>
      // Na mesma linha, o hífen do corte sai.
      !line ? text : glued ? line.slice(0, -1) + text : `${line} ${text}`,
    "",
  );
}

const widest = (lines: string[]) => Math.max(...lines.map(titleWidth));
