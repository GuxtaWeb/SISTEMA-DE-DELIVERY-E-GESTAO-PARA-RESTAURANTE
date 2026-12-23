import gsap from "gsap";

const PIECES = 4;

type Source = { src: string; srcSet?: string };

/**
 * O ingrediente cai no prato quando entra no pedido e salta dele quando sai.
 * Só enfeite: as cópias somem no fim e nada depende delas.
 */
export function tossIngredient(
  scene: Element,
  image: Source,
  direction: "in" | "out",
) {
  const tray = scene.querySelector<HTMLElement>("[data-toss]");
  const dish = scene.querySelector<HTMLElement>("[data-dish]");
  if (!tray || !dish) return;

  const { width, height, bottom } = tray.getBoundingClientRect();
  // No celular, quem está nas últimas opções já não vê o prato.
  if (bottom < height / 2) return;

  const pieces = Array.from({ length: PIECES }, () => createPiece(image));
  tray.append(...pieces);

  const show = gsap.timeline({
    onComplete: () => pieces.forEach((piece) => piece.remove()),
  });
  pieces.forEach((piece, index) => {
    // De -1, na esquerda, a 1, na direita.
    const side = (index / (PIECES - 1)) * 2 - 1;
    const start = index * 0.06;
    gsap.set(piece, { width: width * gsap.utils.random(0.15, 0.21) });

    if (direction === "in") {
      show
        .fromTo(
          piece,
          {
            x: side * width * 0.4,
            y: -height * 0.8,
            rotation: gsap.utils.random(-160, 160),
          },
          {
            x: side * width * 0.14,
            y: 0,
            rotation: 0,
            scale: 0.6,
            duration: 0.5,
            ease: "power2.in",
          },
          start,
        )
        .to(piece, { opacity: 0, duration: 0.08 }, start + 0.46);
      return;
    }

    const peak = -height * gsap.utils.random(0.42, 0.62);
    show
      .fromTo(
        piece,
        { x: side * width * 0.1, y: 0, scale: 0.5 },
        { y: peak, scale: 1, duration: 0.34, ease: "power2.out" },
        start / 2,
      )
      .to(piece, { y: height * 0.35, duration: 0.5, ease: "power2.in" }, ">")
      .to(
        piece,
        {
          x: side * width * 0.7,
          rotation: side * 260,
          duration: 0.84,
          ease: "none",
        },
        start / 2,
      )
      .to(piece, { opacity: 0, duration: 0.2 }, start / 2 + 0.64);
  });

  // O prato sente: afunda quando recebe, pula quando perde.
  const squash =
    direction === "in"
      ? { scaleX: 1.035, scaleY: 0.93 }
      : { scaleX: 0.97, scaleY: 1.05 };
  show.fromTo(
    dish,
    squash,
    {
      scaleX: 1,
      scaleY: 1,
      duration: 0.7,
      ease: "elastic.out(1, 0.5)",
      clearProps: "transform",
      immediateRender: false,
    },
    direction === "in" ? 0.48 : 0,
  );
}

function createPiece({ src, srcSet }: Source): HTMLImageElement {
  const piece = document.createElement("img");
  if (srcSet) piece.srcset = srcSet;
  piece.src = src;
  piece.alt = "";
  return piece;
}
