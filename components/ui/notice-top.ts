const GAP = 8;
/** O que sobra ao menos para o texto e o botão de dispensar. */
const LEAST = 128;

/** Onde começa a pilha de avisos, em pixels da tela. */
export function noticeTop(bottoms: number[], viewportHeight: number) {
  const below = Math.max(0, ...bottoms) + GAP;
  return Math.round(Math.min(below, viewportHeight - LEAST));
}

/**
 * Altura para a pilha: ela rola antes de cobrir a barra de salvar. Em tela
 * apertada fica ao menos um aviso, que é o que diz se salvou.
 */
export function noticeRoom(
  top: number,
  viewportHeight: number,
  saveBars: { top: number; bottom: number }[],
  rem: number,
) {
  const limits = saveBars
    .filter((bar) => bar.bottom > top)
    .map((bar) => bar.top);
  const end = viewportHeight - GAP - top;
  const free = Math.min(viewportHeight, ...limits) - GAP - top;
  return Math.round(Math.max(free, Math.min(4 * rem, end)));
}
