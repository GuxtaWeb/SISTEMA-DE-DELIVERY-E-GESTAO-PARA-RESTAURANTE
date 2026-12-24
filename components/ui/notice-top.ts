const GAP = 8;
/** O que sobra ao menos para o texto e o botão de dispensar. */
const LEAST = 128;

/** Onde começa a pilha de avisos, em pixels da tela. */
export function noticeTop(bottoms: number[], viewportHeight: number) {
  const below = Math.max(0, ...bottoms) + GAP;
  return Math.round(Math.min(below, viewportHeight - LEAST));
}
