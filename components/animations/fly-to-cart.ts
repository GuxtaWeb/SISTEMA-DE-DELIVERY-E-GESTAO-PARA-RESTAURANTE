import gsap from "gsap";

/** Segundos do salto até a sacola. */
const FLIGHT = 0.82;
/** Quanto o prato sobe antes de cair, em pixels. */
const HOP = 70;
/** Tamanho com que ele entra na sacola, em pixels. */
const LANDING_SIZE = 28;

/**
 * O prato salta do card até o botão do carrinho que estiver na tela. Só
 * enfeite: o item já foi guardado quando isto começa.
 */
export function flyToCart(card: Element) {
  const dish = findVisible(card.querySelectorAll("[data-dish] img"));
  const target = findVisible(document.querySelectorAll("[data-cart-target]"));
  if (!dish || !target) return;

  const from = dish.getBoundingClientRect();
  const to = target.getBoundingClientRect();
  const flyer = launch(dish, from);

  const x = center(to).x - center(from).x;
  const y = center(to).y - center(from).y;
  const flight = gsap.timeline({ onComplete: () => flyer.remove() });

  if (y > 0) {
    // Sacola embaixo: sobe um pouco e cai nela.
    flight
      .to(flyer, { y: -HOP, duration: FLIGHT * 0.4, ease: "power2.out" }, 0)
      .to(flyer, { y, duration: FLIGHT * 0.6, ease: "power2.in" }, ">");
  } else {
    // Sacola em cima: sobe rápido e vira para ela, sem sair da tela.
    flight.to(flyer, { y, duration: FLIGHT, ease: "power2.out" }, 0);
  }

  flight
    .to(flyer, { x, duration: FLIGHT, ease: "power2.in" }, 0)
    .to(
      flyer,
      {
        scale: LANDING_SIZE / from.width,
        rotation: x > 0 ? 40 : -40,
        duration: FLIGHT,
        ease: "power1.in",
      },
      0,
    )
    .to(flyer, { opacity: 0, duration: 0.06 }, FLIGHT)
    .fromTo(
      target,
      { scaleX: 1.14, scaleY: 0.84 },
      {
        scaleX: 1,
        scaleY: 1,
        duration: 0.56,
        ease: "elastic.out(1, 0.45)",
        clearProps: "transform",
        // Senão a sacola se amassa antes de o prato chegar.
        immediateRender: false,
      },
      FLIGHT - 0.04,
    );
}

/** Uma cópia do prato, solta por cima da página. */
function launch(dish: Element, { top, left, width, height }: DOMRect) {
  const flyer = dish.cloneNode() as HTMLElement;
  flyer.removeAttribute("loading");
  flyer.setAttribute("aria-hidden", "true");
  Object.assign(flyer.style, {
    position: "fixed",
    zIndex: "60",
    inset: "auto",
    top: `${top}px`,
    left: `${left}px`,
    width: `${width}px`,
    height: `${height}px`,
    maxWidth: "none",
    objectFit: "contain",
    pointerEvents: "none",
  });
  document.body.append(flyer);
  return flyer;
}

/** O último à vista: a barra de baixo vence o cabeçalho; o palco, a miniatura. */
function findVisible(elements: NodeListOf<Element>): Element | undefined {
  return [...elements]
    .filter((element) => {
      const { width, top, bottom } = element.getBoundingClientRect();
      return width > 0 && bottom > 0 && top < window.innerHeight;
    })
    .at(-1);
}

function center({ left, top, width, height }: DOMRect) {
  return { x: left + width / 2, y: top + height / 2 };
}
