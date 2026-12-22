/**
 * Largura das letras da Dela Gothic One, em frações do corpo da fonte.
 * Trocar a fonte dos títulos exige medir de novo com canvas.measureText.
 */
const WIDTHS: [width: number, letters: string][] = [
  [0.2, " "],
  [0.27, ".,:;"],
  [0.29, "'’"],
  [0.31, "!"],
  [0.32, "jl"],
  [0.35, "i"],
  [0.36, "()"],
  [0.47, "f"],
  [0.49, "-“”"],
  [0.5, '/"'],
  [0.51, "t"],
  [0.57, "+"],
  [0.58, "r–"],
  [0.59, "1"],
  [0.66, "I"],
  [0.67, "z"],
  [0.68, "x"],
  [0.7, "hnuvy"],
  [0.71, "cs"],
  [0.73, "depq"],
  [0.74, "abgoºª"],
  [0.75, "k"],
  [0.76, "?"],
  [0.77, "&"],
  [0.78, "7"],
  [0.8, "L"],
  [0.84, "2"],
  [0.86, "F69"],
  [0.87, "EZ"],
  [0.88, "wJRX358"],
  [0.89, "BDP%$"],
  [0.9, "V"],
  [0.92, "GHKNSU04"],
  [0.94, "ACTY"],
  [0.97, "OQ"],
  [1.09, "M"],
  [1.1, "mW"],
];

const WIDEST = 1.1;

const widthByLetter = new Map(
  WIDTHS.flatMap(([width, letters]) =>
    [...letters].map((letter) => [letter, width] as const),
  ),
);

/** Quantas vezes o corpo da fonte a linha ocupa. */
export function titleWidth(line: string): number {
  // Acento não muda a largura da letra.
  const letters = line.normalize("NFD").replace(/\p{Diacritic}/gu, "");
  return [...letters].reduce(
    (total, letter) => total + (widthByLetter.get(letter) ?? WIDEST),
    0,
  );
}
