import gsap from "gsap";
import { seatOf, type Direction, type Seat } from "@/lib/showcase/banner-state";
import {
  slotsFor,
  type IngredientSlot,
  type Screen,
} from "@/lib/showcase/ingredient-slots";

export type Swap = {
  /** Slide que sai e slide que entra, na ordem do banner. */
  from: number;
  to: number;
  direction: Direction;
};

export type SwapEvents = {
  /** As setas podem liberar. */
  onSettled: () => void;
  /** Nada mais se move: hora de fazer o trabalho pesado. */
  onRest: () => void;
};

/**
 * O roteiro, em segundos. O clarão e as migalhas são CSS e seguem os mesmos
 * tempos. Ver docs/identidade-visual.md, item 7.
 */
const AT = {
  leave: 0,
  pull: 0.07,
  burst: 0.36,
  enter: 0.42,
  neighbors: 0.8,
  title: 0.88,
  text: 1.04,
  actions: 1.14,
  /** As setas liberam. As peças mais leves ainda terminam de assentar. */
  settled: 1.7,
};

/** De onde os ingredientes saem: o miolo do prato, em fração da parede. */
const ORIGIN = { x: 0.5, y: 0.6 };

/** Fora da tela, em múltiplos da distância do assento lateral. */
const OFFSTAGE = 1.9;

/** Acelera até sumir, como quem é puxado para fora do palco. */
const plunge = (time: number) => time ** 2.4;

const { random } = gsap.utils;

type SidePose = { x: number; y: number; scale: number };
type Flight = { piece: HTMLElement; slot: IngredientSlot; x: number; y: number };
/** `exit` é o quanto falta para a peça sair inteira pela borda. */
type Escape = { piece: HTMLElement; exit: number };

/**
 * Troca um prato por outro com a explosão de ingredientes.
 *
 * O React já deixou o palco no estado final. Aqui cada peça volta para onde
 * estava e viaja até lá; no fim, os estilos da animação saem e o CSS assume.
 * Nada depende de qual slide é: um slide novo é só dado.
 */
export function swapScene(
  stage: HTMLElement,
  { from, to, direction }: Swap,
  { onSettled, onRest }: SwapEvents,
): gsap.core.Timeline {
  const dishes = find(stage, "dish");
  const copies = find(stage, "copy");
  const groups = find(stage, "ingredients");

  // Primeiro todas as leituras, depois as escritas: misturar as duas obriga o
  // navegador a refazer os estilos a cada peça.
  const scenery = find(stage, "scenery")[0];
  const { clientWidth: width, clientHeight: height } = scenery;
  const seats = readSeats(scenery, width, height);
  const leaving = readEscapes(groups[from], width, direction);
  const entering = readFlights(stage, groups[to], width, height);
  const throwDistance = (width + dishes[0].offsetWidth) * 0.55;

  // O GSAP confia no que está escrito na peça e não precisa consultar o CSS.
  // Só quem sai precisa contrariar o CSS para continuar visível.
  write([...groups, ...copies], { visibility: "" });
  write([groups[from], copies[from]], { visibility: "visible" });
  write(dishes, { visibility: "visible", zIndex: "auto" });
  write(copies, { opacity: "1" });
  write([...entering.map(({ piece }) => piece), ...textsOf(copies[to])], {
    opacity: "0",
  });

  const timeline = gsap.timeline({ onComplete: rest });

  leaveCopy(copies[from]);
  leaving.forEach(pullAway);
  dishes.forEach(moveDish);
  entering.forEach(launch);
  enterCopy(copies[to]);

  return timeline.call(onSettled, undefined, AT.settled);

  /** Devolve ao CSS quem não termina na posição natural. */
  function rest() {
    const pictures = [...find(stage, "sharp"), ...find(stage, "soft")];
    clear([...groups, ...copies, ...dishes, ...pictures]);
    onRest();
  }

  function leaveCopy(copy: HTMLElement) {
    timeline
      .fromTo(
        copy,
        { x: 0 },
        { x: -direction * width * 0.55, duration: 0.42, ease: plunge },
        AT.leave,
      )
      .fromTo(
        copy,
        { opacity: 1 },
        { opacity: 0, duration: 0.24, ease: "power1.in" },
        0.14,
      );
  }

  /** Quem ainda estava no ar parte de onde está, sem voltar ao lugar. */
  function pullAway({ piece, exit }: Escape, order: number) {
    timeline.to(
      piece,
      {
        x: exit - direction * width * random(0.08, 0.4),
        y: height * random(-0.14, 0.18),
        rotation: `-=${direction * random(70, 190)}`,
        scale: 0.6,
        duration: 0.4,
        ease: plunge,
      },
      AT.pull + order * 0.014,
    );
  }

  function moveDish(dish: HTMLElement, slide: number) {
    const before = seatOf(slide, from, dishes.length);
    const after = seatOf(slide, to, dishes.length);

    if (after === "center" && before !== "center") {
      return bringToCenter(dish, before);
    }
    if (before === "center") throwOut(dish);
    else if (before === "away") write(dish, { visibility: "hidden" });
    else slideOut(dish, seats[before]);
    if (after === "left" || after === "right") slideIn(dish, seats[after]);
  }

  /** O vizinho desfocado toma impulso, avança para a frente e passa do ponto. */
  function bringToCenter(dish: HTMLElement, before: Exclude<Seat, "center">) {
    const [sharp] = find(dish, "sharp");
    const [soft] = find(dish, "soft");
    const seat = seats[before === "away" ? sideOf(direction) : before];
    const start = before === "away" ? seat.x * OFFSTAGE : seat.x;
    const enters = AT.enter;

    write(dish, { zIndex: "3" });
    write(sharp, { opacity: "0" });
    write(soft, { opacity: "1" });
    timeline
      .fromTo(
        dish,
        { x: start, y: seat.y, scale: seat.scale, rotation: 0 },
        { x: start * 1.14, duration: enters, ease: "sine.inOut" },
        0,
      )
      .to(dish, { x: 0, duration: 0.98, ease: "back.out(1.35)" }, enters)
      .to(dish, { y: 0, duration: 0.6, ease: "power2.inOut" }, enters)
      .to(dish, { scale: 1, duration: 0.92, ease: "back.out(1.7)" }, enters)
      .to(
        dish,
        { rotation: direction * 9, duration: 0.22, ease: "sine.out" },
        enters,
      )
      .to(
        dish,
        { rotation: 0, duration: 0.8, ease: "back.out(2.4)" },
        enters + 0.22,
      )
      .fromTo(
        sharp,
        { opacity: 0 },
        { opacity: 1, duration: 0.14, ease: "none" },
        enters + 0.04,
      )
      .fromTo(
        soft,
        { opacity: 1 },
        { opacity: 0, duration: 0.16, ease: "none" },
        enters + 0.14,
      );
  }

  function throwOut(dish: HTMLElement) {
    const [sharp] = find(dish, "sharp");
    const [soft] = find(dish, "soft");

    write(dish, { zIndex: "3" });
    write(sharp, { opacity: "1" });
    write(soft, { opacity: "0" });
    timeline
      .fromTo(
        dish,
        { x: 0, y: 0, scale: 1, rotation: 0 },
        {
          x: -direction * throwDistance,
          scale: 0.74,
          rotation: -direction * 11,
          duration: 0.52,
          ease: plunge,
        },
        AT.leave,
      )
      .set(dish, { visibility: "hidden", zIndex: "auto" }, 0.53)
      .set(sharp, { opacity: 0 }, 0.54)
      .set(soft, { opacity: 1 }, 0.54);
  }

  function slideOut(dish: HTMLElement, { x, y, scale }: SidePose) {
    timeline
      .fromTo(
        dish,
        { x, y, scale },
        { x: x * OFFSTAGE, duration: 0.42, ease: "power2.in" },
        AT.leave,
      )
      .set(dish, { visibility: "hidden" }, 0.43);
  }

  function slideIn(dish: HTMLElement, { x, y, scale }: SidePose) {
    timeline
      .set(
        dish,
        { x: x * OFFSTAGE, y, scale, rotation: 0, visibility: "visible" },
        AT.neighbors,
      )
      .to(dish, { x, duration: 0.86, ease: "power3.out" }, AT.neighbors);
  }

  /** Curvas diferentes em x e y fazem o arco. Giro em três eixos dá o volume. */
  function launch({ piece, slot, x, y }: Flight) {
    const at = AT.burst + slot.delay;
    const { duration } = slot;

    timeline
      .fromTo(
        piece,
        { x },
        { x: 0, duration, ease: `back.out(${slot.overshoot})` },
        at,
      )
      .fromTo(piece, { y }, { y: 0, duration: duration * 0.86, ease: "expo.out" }, at)
      .fromTo(
        piece,
        { scale: 0.1 },
        { scale: 1, duration: duration * 0.8, ease: "back.out(2.2)" },
        at,
      )
      .fromTo(
        piece,
        {
          rotation: -slot.spin,
          rotationX: random(-80, 80),
          rotationY: random(-70, 70),
          transformPerspective: 900,
        },
        {
          rotation: 0,
          rotationX: 0,
          rotationY: 0,
          duration: duration * 1.1,
          ease: "power3.out",
        },
        at,
      )
      .fromTo(
        piece,
        { opacity: 0 },
        { opacity: 1, duration: 0.1, ease: "none" },
        at,
      );
  }

  function enterCopy(copy: HTMLElement) {
    const rise = { y: 0, opacity: 1, duration: 0.55, ease: "power3.out" };
    // Pode ter saído de cena para o lado em uma troca anterior.
    timeline.set(copy, { x: 0 }, 0);
    timeline
      .fromTo(
        find(copy, "eyebrow"),
        { y: 14, scale: 0.86, opacity: 0 },
        { ...rise, scale: 1, ease: "back.out(1.8)" },
        AT.title - 0.04,
      )
      .fromTo(
        find(copy, "line"),
        { yPercent: 124, rotation: direction * 3 },
        {
          yPercent: 0,
          rotation: 0,
          duration: 0.72,
          ease: "expo.out",
          stagger: 0.09,
        },
        AT.title,
      )
      .fromTo(find(copy, "text"), { y: 16, opacity: 0 }, rise, AT.text)
      .fromTo(
        find(copy, "action"),
        { y: 18, opacity: 0 },
        { ...rise, stagger: 0.07 },
        AT.actions,
      );
  }
}

/**
 * Guarda a posição de repouso de cada peça enquanto ninguém espera. Sem isso,
 * o primeiro toque na seta pagaria por todas as leituras de uma vez.
 */
export function prepare(stage: HTMLElement) {
  allParts(stage).forEach((part) => gsap.getProperty(part, "x"));
}

/** Devolve tudo ao CSS, para quando a animação deixa de ser usada. */
export function release(stage: HTMLElement) {
  clear(allParts(stage));
}

/** O CSS decide onde ficam os pratos vizinhos; aqui só se lê. */
function readSeats(
  scenery: HTMLElement,
  width: number,
  height: number,
): Record<"left" | "right", SidePose> {
  const style = getComputedStyle(scenery);
  const read = (name: string) => Number(style.getPropertyValue(name));
  const x = (read("--seat-x") / 100) * width;
  const y = (-read("--seat-y") / 100) * height;
  const scale = read("--seat-scale");

  return { left: { x: -x, y, scale }, right: { x, y, scale } };
}

function readEscapes(
  group: HTMLElement,
  width: number,
  direction: Direction,
): Escape[] {
  return find(group, "ingredient")
    .filter(isShown)
    .map((piece) => ({
      piece,
      exit:
        direction > 0
          ? -(piece.offsetLeft + piece.offsetWidth)
          : width - piece.offsetLeft,
    }));
}

/** De cada vaga até a origem da explosão. */
function readFlights(
  stage: HTMLElement,
  group: HTMLElement,
  width: number,
  height: number,
): Flight[] {
  const screen: Screen =
    stage.clientWidth > stage.clientHeight ? "wide" : "tall";
  const pieces = find(group, "ingredient").filter(isShown);
  const slots = slotsFor(screen, pieces.length);

  return pieces.map((piece, order) => ({
    piece,
    slot: slots[order],
    x: width * ORIGIN.x - (piece.offsetLeft + piece.offsetWidth / 2),
    y: height * ORIGIN.y - (piece.offsetTop + piece.offsetHeight / 2),
  }));
}

function sideOf(direction: Direction): "left" | "right" {
  return direction > 0 ? "right" : "left";
}

type Written = Partial<
  Record<"opacity" | "visibility" | "zIndex" | "transform", string>
>;

function write(parts: HTMLElement | HTMLElement[], values: Written) {
  for (const part of [parts].flat()) Object.assign(part.style, values);
}

function clear(parts: HTMLElement[]) {
  write(parts, { opacity: "", visibility: "", zIndex: "", transform: "" });
}

const TEXTS = ["eyebrow", "text", "action"];

function textsOf(copy: HTMLElement): HTMLElement[] {
  return TEXTS.flatMap((part) => find(copy, part));
}

function allParts(stage: HTMLElement): HTMLElement[] {
  return ["dish", "ingredient", "copy", "line", ...TEXTS].flatMap((part) =>
    find(stage, part),
  );
}

/** Peças a mais ficam com display: none em telas pequenas. */
function isShown(piece: HTMLElement): boolean {
  return piece.offsetWidth > 0;
}

function find(parent: HTMLElement, part: string): HTMLElement[] {
  return [...parent.querySelectorAll<HTMLElement>(`[data-part="${part}"]`)];
}
