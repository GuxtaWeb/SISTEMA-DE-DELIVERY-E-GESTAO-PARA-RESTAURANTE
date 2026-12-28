import type { Direction } from "@/lib/showcase/banner-state";

/** Quanto dura uma troca, sem pressa. */
export const SWAP_MS = 970;

/**
 * O ritmo da cortina: [tempo, quanto do palco já foi descoberto]. Ela hesita
 * na beirada por meio segundo e então varre quase tudo de uma vez.
 */
const RHYTHM = [
  [0, 0],
  [0.031, 0.006],
  [0.134, 0.012],
  [0.206, 0.023],
  [0.278, 0.047],
  [0.34, 0.07],
  [0.412, 0.105],
  [0.485, 0.158],
  [0.546, 0.246],
  [0.583, 0.55],
  [0.62, 0.825],
  [0.69, 0.9],
  [0.79, 0.94],
  [0.85, 0.956],
  [0.93, 0.975],
  [1, 1],
] as const;

/** Cada camada do palco, do fundo para a frente. */
export type Depth = "word" | "shadow" | "burger" | "pieces" | "corners";

/**
 * De quão longe cada camada chega, em larguras do palco. Distâncias
 * diferentes é que dão a profundidade; os mesmos números estão na entrada
 * feita em CSS, em opening.module.css.
 */
const APPROACH: Record<Depth, number> = {
  word: 0.4,
  shadow: 0.3,
  burger: 0.15,
  pieces: 0.55,
  corners: 0.75,
};

/** Quanto a cena que sai é arrastada junto com a cortina. */
const DRIFT = 0.14;

export type SwapPose = {
  /**
   * Quanto cada janela andou, em px. O que está dentro anda o mesmo tanto
   * para trás: a imagem fica parada e só o recorte se move.
   */
  leaving: number;
  entering: number;
  /** A deriva das camadas que saem, em px. */
  drift: number;
  /** O que falta para cada camada que entra chegar ao lugar, em px. */
  approach: Record<Depth, number>;
  fire: {
    /** Onde está a borda da cortina, de 0 a 1. */
    at: number;
    heat: number;
    /** De que lado ficou o que já foi descoberto. */
    side: Direction;
  };
  /** A varrida sopra as labaredas. */
  isGusty: boolean;
};

/** Quanto do palco já foi descoberto, de 0 a 1. */
export function curtain(progress: number): number {
  const next = RHYTHM.findIndex(([time]) => time > progress);
  if (next === -1) return 1;
  if (next === 0) return 0;
  const [startTime, start] = RHYTHM[next - 1];
  const [endTime, end] = RHYTHM[next];
  return start + (end - start) * ramp(startTime, endTime, progress);
}

/** Onde tudo está em um instante da troca; `density` é a tela do aparelho. */
export function swapPose(
  progress: number,
  direction: Direction,
  width: number,
  density: number,
): SwapPose {
  const open = curtain(progress);
  // No pixel do aparelho: entre as duas janelas não sobra fresta.
  const cut = Math.round(open * width * density) / density;
  const missing = (1 - clamp((progress - 0.5) / 0.42)) ** 2;
  const approach = (depth: Depth) =>
    direction * missing * APPROACH[depth] * width;

  return {
    leaving: -direction * cut || 0,
    entering: direction * (width - cut) || 0,
    drift: -direction * open * DRIFT * width || 0,
    approach: {
      word: approach("word"),
      shadow: approach("shadow"),
      burger: approach("burger"),
      pieces: approach("pieces"),
      corners: approach("corners"),
    },
    fire: {
      at: direction > 0 ? 1 - open : open,
      heat: ramp(0, 0.15, progress) * (1 - ramp(0.88, 1, progress)),
      side: direction,
    },
    isGusty: progress > 0.42 && progress < 0.75,
  };
}

/** De 0 a 1 entre os dois instantes, sem tranco nas pontas. */
function ramp(start: number, end: number, time: number): number {
  const part = clamp((time - start) / (end - start));
  return part * part * (3 - 2 * part);
}

function clamp(value: number): number {
  return Math.min(1, Math.max(0, value));
}
