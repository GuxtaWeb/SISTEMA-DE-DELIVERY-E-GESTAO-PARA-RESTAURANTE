import gsap from "gsap";

/**
 * O prato salta do card até o botão do carrinho que estiver na tela.
 * Só enfeite: o item já foi guardado quando isto começa.
 */
export function flyToCart(dish: HTMLImageElement) {
  const target = findVisibleTarget();
  if (!target) return;

  const from = dish.getBoundingClientRect();
  const to = target.getBoundingClientRect();
  const flyer = dish.cloneNode() as HTMLImageElement;
  flyer.removeAttribute("loading");
  flyer.setAttribute("aria-hidden", "true");
  Object.assign(flyer.style, {
    position: "fixed",
    zIndex: "60",
    top: `${from.top}px`,
    left: `${from.left}px`,
    width: `${from.width}px`,
    height: `${from.height}px`,
    maxWidth: "none",
    objectFit: "contain",
    pointerEvents: "none",
    viewTransitionName: "none",
  });
  document.body.append(flyer);

  const x = to.left + to.width / 2 - (from.left + from.width / 2);
  const y = to.top + to.height / 2 - (from.top + from.height / 2);
  const peak = Math.min(y, 0) - 70;
  const lands = 0.82;

  gsap
    .timeline({ onComplete: () => flyer.remove() })
    .to(flyer, { x, duration: lands, ease: "power1.in" }, 0)
    .to(flyer, { y: peak, duration: lands * 0.45, ease: "power2.out" }, 0)
    .to(flyer, { y, duration: lands * 0.55, ease: "power2.in" }, lands * 0.45)
    .to(flyer, { scale: 28 / from.width, duration: lands, ease: "power2.in" }, 0)
    .to(flyer, { rotation: x > 0 ? 40 : -40, duration: lands, ease: "none" }, 0)
    .to(flyer, { opacity: 0, duration: 0.1 }, lands - 0.08)
    .fromTo(
      target,
      { scaleX: 1.18, scaleY: 0.82 },
      {
        scaleX: 1,
        scaleY: 1,
        duration: 0.56,
        ease: "elastic.out(1, 0.45)",
        clearProps: "transform",
      },
      lands - 0.04,
    );
}

/** Pode haver mais de um: cabeçalho e barra de baixo. Vale o último à vista. */
function findVisibleTarget(): HTMLElement | undefined {
  return [...document.querySelectorAll<HTMLElement>("[data-cart-target]")]
    .filter((element) => {
      const { width, top, bottom } = element.getBoundingClientRect();
      return width > 0 && bottom > 0 && top < window.innerHeight;
    })
    .at(-1);
}
