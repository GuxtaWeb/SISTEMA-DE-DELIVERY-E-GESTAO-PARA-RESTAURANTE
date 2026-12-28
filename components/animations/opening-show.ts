import { createFire, type Fire } from "@/lib/opening/fire";
import { SWAP_MS, swapPose, type Depth, type SwapPose } from "@/lib/opening/swap";
import type { Direction } from "@/lib/showcase/banner-state";

export type Swap = {
  /** Ato que sai e ato que entra, na ordem da abertura. */
  from: number;
  to: number;
  direction: Direction;
};

export type OpeningShow = {
  swap: (swap: Swap, onSettled: () => void) => void;
  /** Tem alguém na fila: a troca em curso corre. */
  hurry: () => void;
  /** O React já escondeu o ato que saiu: os estilos da troca podem ir. */
  rest: () => void;
  play: (isPlaying: boolean) => void;
  dispose: () => void;
};

const HURRY = 1.7;

/** Um engasgo do aparelho atrasa a cena em vez de pular um pedaço dela. */
const LONGEST_STEP_MS = 50;

/** Telas de 120 Hz ou mais não precisam do fogo em todos os quadros. */
const SHORTEST_STEP_MS = 14;

/** Quantos pixels o fogo pinta, no máximo. Ele é macio: dá para ampliar. */
const MOST_PIXELS = 420_000;

/** Degraus de nitidez, para o aparelho que não dá conta. */
const SHARPNESS = [1, 0.7, 0.5];
const SAMPLE = 45;
const WARM_UP_MS = 1200;
const SLOW_MS = 24;
const HOPELESS_MS = 70;

/** O instante do quadro parado, escolhido a olho: labaredas cheias. */
const STILL_TIME = 14.3;

type Moving = { element: HTMLElement; shift: (pose: SwapPose) => number };

/**
 * Tudo o que se mexe na abertura por JavaScript: a cortina e o fogo, no mesmo
 * quadro, para a borda em chamas nunca descolar do corte. Com `isStill`, o
 * fogo é um quadro só, parado.
 */
export function startShow(
  stage: HTMLElement,
  { isStill }: { isStill: boolean },
): OpeningShow {
  const canvases = [...stage.querySelectorAll<HTMLElement>("[data-fire]")].map(
    (host) => {
      // Nasce aqui e não no React: um canvas que já perdeu a placa de vídeo
      // não serve para começar de novo quando a página volta.
      const canvas = document.createElement("canvas");
      host.append(canvas);
      return canvas;
    },
  );
  const [back, front] = canvases;

  let fire: Fire | null = null;
  let isDisposed = false;
  let isPlaying = false;
  let frame = 0;
  let last = 0;
  let width = 1;
  let height = 1;

  let time = Math.random() * 60;
  let surge = 0;
  let sharpness = 0;
  let sample: number[] = [];
  let warmUp = WARM_UP_MS;

  let progress = 0;
  let speed = 1;
  let moving: Moving[] = [];
  let swap: (Swap & { onSettled: () => void }) | null = null;
  let pose: SwapPose | null = null;

  function measure() {
    ({ clientWidth: width, clientHeight: height } = stage);
    if (!fire) return;
    const density =
      Math.min(
        1,
        window.devicePixelRatio,
        Math.sqrt(MOST_PIXELS / Math.max(1, width * height)),
      ) * SHARPNESS[sharpness];
    fire.resize(width, height, density);
    paint();
  }

  function paint() {
    fire?.draw({
      time: isStill ? STILL_TIME : time,
      surge,
      edge: pose?.fire ?? null,
    });
  }

  async function light() {
    try {
      const sparkCount = width < 700 ? 46 : 90;
      const created = await createFire(back, front, sparkCount);
      if (isDisposed) return created?.dispose();
      fire = created;
    } catch (error) {
      // Sem fogo a abertura continua inteira, só com o clarão em CSS.
      console.warn("O fogo da abertura ficou de fora.", error);
    }
    if (!fire) return;
    measure();
    stage.dataset.lit = "";
    warmUp = WARM_UP_MS;
  }

  function putOut() {
    fire = null;
    delete stage.dataset.lit;
  }

  /** Baixa a nitidez de quem está engasgando e, sem jeito, apaga o fogo. */
  function watchPace(delta: number) {
    warmUp -= delta;
    if (warmUp > 0) return;
    sample.push(delta);
    if (sample.length < SAMPLE) return;
    const median = sample.sort((a, b) => a - b)[SAMPLE >> 1];
    sample = [];
    if (median <= SLOW_MS) return;
    if (sharpness < SHARPNESS.length - 1) {
      sharpness += 1;
      measure();
    } else if (median > HOPELESS_MS) {
      fire?.dispose();
      putOut();
    }
  }

  function advanceSwap(delta: number) {
    if (!swap) return;
    progress = Math.min(1, progress + (delta * speed) / SWAP_MS);
    applyPose(swap.direction);
    if (progress < 1) return;
    const { onSettled } = swap;
    swap = null;
    pose = null;
    onSettled();
  }

  function applyPose(direction: Direction) {
    const next = swapPose(progress, direction, width, window.devicePixelRatio);
    for (const { element, shift } of moving) {
      element.style.transform = `translate3d(${shift(next)}px, 0, 0)`;
    }
    pose = next;
  }

  function tick(now: number) {
    // O relógio do quadro pode estar um pouco atrás do de quem o pediu.
    const delta = Math.max(0, now - last);
    if (!swap && delta < SHORTEST_STEP_MS) return request();
    last = now;
    const step = Math.min(delta, LONGEST_STEP_MS);
    if (!swap && isPlaying && fire) watchPace(delta);
    advanceSwap(step);
    time += step / 1000;
    const gust = pose?.isGusty ? 1 : 0;
    surge += (gust - surge) * (1 - Math.exp(-step / (gust ? 80 : 420)));
    paint();
    request();
  }

  function request() {
    // Em pausa o fogo ainda se acalma da última troca antes de parar.
    const isBurning = fire && (isPlaying || surge > 0.02);
    const isNeeded = !isDisposed && (swap || isBurning);
    frame = isNeeded ? requestAnimationFrame(tick) : 0;
  }

  function wake() {
    if (frame) return;
    last = performance.now();
    sample = [];
    request();
  }

  function clear() {
    for (const { element } of moving) element.style.transform = "";
    moving = [];
  }

  const listeners = new AbortController();
  for (const canvas of canvases) {
    const { signal } = listeners;
    canvas.addEventListener(
      "webglcontextlost",
      (event) => {
        // Sem isto o navegador não devolve a placa de vídeo depois.
        event.preventDefault();
        putOut();
      },
      { signal },
    );
    canvas.addEventListener(
      "webglcontextrestored",
      () => {
        const isMissing = canvases.some(
          (each) => each.getContext("webgl")?.isContextLost() ?? true,
        );
        if (!isMissing) void light().then(wake);
      },
      { signal },
    );
  }

  const observer = new ResizeObserver(measure);
  observer.observe(stage);
  measure();
  void light().then(wake);

  return {
    swap({ from, to, direction }, onSettled) {
      clear();
      const pieces = findPieces(stage);
      moving = [
        ...pieces(from, "window", (pose) => pose.leaving),
        ...pieces(from, "content", (pose) => -pose.leaving),
        ...pieces(from, "depth", (pose) => pose.drift),
        ...pieces(to, "window", (pose) => pose.entering),
        ...pieces(to, "content", (pose) => -pose.entering),
        ...pieces(to, "depth", (pose, depth) => pose.approach[depth]),
      ];
      swap = { from, to, direction, onSettled };
      progress = 0;
      speed = 1;
      applyPose(direction);
      wake();
    },
    hurry() {
      speed = HURRY;
    },
    rest: clear,
    play(next) {
      isPlaying = next && !isStill;
      if (isPlaying) wake();
    },
    dispose() {
      isDisposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      listeners.abort();
      fire?.dispose();
      putOut();
      clear();
      canvases.forEach((canvas) => canvas.remove());
      // Quem esperava o fim da troca não pode ficar esperando para sempre.
      swap?.onSettled();
    },
  };
}

/** As partes de um ato, que está repartido entre o plano de trás e o da frente. */
function findPieces(stage: HTMLElement) {
  return (
    act: number,
    part: "window" | "content" | "depth",
    shift: (pose: SwapPose, depth: Depth) => number,
  ): Moving[] =>
    [
      ...stage.querySelectorAll<HTMLElement>(
        part === "window"
          ? `[data-act="${act}"]`
          : `[data-act="${act}"] [data-${part}]`,
      ),
    ].map((element) => ({
      element,
      shift: (pose) => shift(pose, element.dataset.depth as Depth),
    }));
}
