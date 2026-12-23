import { describe, expect, test } from "vitest";
import { slotsFor, SLOT_LIMIT, type Screen } from "./ingredient-slots";

const screens: Screen[] = ["wide", "tall"];
const all = (screen: Screen) => slotsFor(screen, 99);

/** Lado do prato em que a vaga está: esquerda ou direita, em cima ou embaixo. */
const quadrant = ({ x, y }: { x: number; y: number }) =>
  `${x < 50 ? "esquerda" : "direita"} ${y < 50 ? "em cima" : "embaixo"}`;

describe.each(screens)("vagas dos ingredientes em tela %s", (screen) => {
  test("respeitam o limite de peças animadas", () => {
    expect(all(screen)).toHaveLength(SLOT_LIMIT[screen]);
    expect(slotsFor(screen, 3)).toHaveLength(3);
  });

  test("as quatro primeiras saem para quatro direções", () => {
    const directions = new Set(slotsFor(screen, 4).map(quadrant));

    expect(directions.size).toBe(4);
  });

  test("nenhuma repete giro, duração ou tamanho de salto", () => {
    const motions = all(screen).map(
      ({ spin, duration, overshoot }) => `${spin} ${duration} ${overshoot}`,
    );

    expect(new Set(motions).size).toBe(motions.length);
  });

  test("não se amontoam", () => {
    const slots = all(screen);
    // Proporção típica da parede: larga no computador, quase quadrada no celular.
    const [width, height] = screen === "wide" ? [288, 100] : [100, 122];

    slots.forEach((a, index) =>
      slots.slice(index + 1).forEach((b) => {
        const distance = Math.hypot(
          ((a.x - b.x) / 100) * width,
          ((a.y - b.y) / 100) * height,
        );
        expect(distance).toBeGreaterThan((a.size + b.size) / 2);
      }),
    );
  });

  test("os de trás não se escondem atrás do prato", () => {
    const back = all(screen).filter(({ depth }) => depth === "back");

    expect(back.length).toBeGreaterThan(0);
    back.forEach(({ x }) => {
      expect(Math.abs(x - 50)).toBeGreaterThan(20);
    });
  });

  test("os da frente não tapam o meio do prato", () => {
    const front = all(screen).filter(({ depth }) => depth === "front");

    expect(front.length).toBeGreaterThan(0);
    front.forEach(({ x }) => {
      expect(Math.abs(x - 50)).toBeGreaterThan(screen === "wide" ? 14 : 28);
    });
  });
});
