export type Direction = 1 | -1;

type Gesture =
  /** Setas, arrastar, teclado e troca automática. */
  | { type: "step"; direction: Direction }
  /** Traços indicadores. */
  | { type: "goTo"; index: number };

export type BannerAction = Gesture | { type: "settled" };

export type BannerState = {
  /** O slide em cena, ou para onde a troca em curso está indo. */
  index: number;
  /** De onde a troca saiu. Null com a cena parada. */
  leaving: number | null;
  direction: Direction;
  /** O gesto que chegou durante a troca e espera a vez. */
  queued: Gesture | null;
};

export const initialBanner: BannerState = {
  index: 0,
  leaving: null,
  direction: 1,
  queued: null,
};

/**
 * Regra dos cliques repetidos: uma troca por vez, um gesto na fila, o resto
 * ignorado. A animação só obedece a este estado, então não tem como se perder.
 */
export function bannerReducer(
  state: BannerState,
  action: BannerAction,
  count: number,
): BannerState {
  if (action.type === "settled") {
    const resting = { ...state, leaving: null, queued: null };
    return state.queued ? start(resting, state.queued, count) : resting;
  }
  if (state.leaving === null) return start(state, action, count);
  return state.queued ? state : { ...state, queued: action };
}

function start(
  state: BannerState,
  gesture: Gesture,
  count: number,
): BannerState {
  const distance =
    gesture.type === "step"
      ? gesture.direction
      : shortestWay(gesture.index - state.index, count);
  const index = wrap(state.index + distance, count);
  if (index === state.index) return state;

  return {
    index,
    leaving: state.index,
    direction: distance > 0 ? 1 : -1,
    queued: null,
  };
}

export type Seat = "center" | "left" | "right" | "away";

/** Onde o prato de um slide fica quando outro está em cena. */
export function seatOf(slide: number, index: number, count: number): Seat {
  const distance = shortestWay(slide - index, count);
  if (distance === 0) return "center";
  // Com dois slides, o mesmo prato teria de estar dos dois lados.
  if (count < 3 || Math.abs(distance) > 1) return "away";
  return distance > 0 ? "right" : "left";
}

/** Entre -metade e +metade: de 0 para 3, em quatro slides, é um passo para trás. */
function shortestWay(distance: number, count: number): number {
  const forward = wrap(distance, count);
  return forward > count / 2 ? forward - count : forward;
}

function wrap(index: number, count: number): number {
  return ((index % count) + count) % count;
}

/** Quais fotos já podem ser buscadas: a do primeiro, as vizinhas dele ou todas. */
export type ImageReach = "first" | "near" | "all";

/** Quem está em cena ou saindo sempre tem foto: a troca escreve nela. */
export function isWanted(
  slide: number,
  { index, leaving }: Pick<BannerState, "index" | "leaving">,
  reach: ImageReach,
  count: number,
): boolean {
  return (
    slide === 0 ||
    slide === index ||
    slide === leaving ||
    reach === "all" ||
    (reach === "near" && seatOf(slide, 0, count) !== "away")
  );
}
