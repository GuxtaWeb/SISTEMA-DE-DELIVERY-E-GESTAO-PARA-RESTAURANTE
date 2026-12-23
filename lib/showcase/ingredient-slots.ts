/** Tela deitada (computador) ou em pé (celular). */
export type Screen = "wide" | "tall";

export type IngredientSlot = {
  /** Centro da peça, em % da largura e da altura da parede. */
  x: number;
  y: number;
  /** Lado da peça, em % do menor lado da parede. */
  size: number;
  /** Na frente ou atrás do prato. */
  depth: "front" | "back";
  /** Inclinação em repouso, em graus. */
  rotation: number;
  /** Quanto ainda gira durante o voo. O sinal é o sentido. */
  spin: number;
  /** Quanto passa do lugar antes de voltar. Quem está perto passa mais. */
  overshoot: number;
  duration: number;
  delay: number;
};

/** Orçamento de peças animadas. Ver docs/arquitetura.md, item 10. */
export const SLOT_LIMIT: Record<Screen, number> = { wide: 6, tall: 5 };

/**
 * As quatro primeiras vão uma para cada canto, então até um slide com poucos
 * ingredientes parece uma explosão, e não um vento para o lado.
 */
const SLOTS: Record<Screen, IngredientSlot[]> = {
  wide: [
    slot(25.5, 33, 31, "front", -14, -260, 2.1, 1.02, 0),
    slot(70.5, 74, 32, "front", 12, 230, 2.4, 0.98, 0.03),
    slot(74, 24, 23, "back", 20, 300, 1.5, 1.14, 0.06),
    slot(29.5, 81, 21, "back", -8, -200, 1.7, 1.08, 0.04),
    slot(12, 25, 16, "back", 16, -340, 1.2, 1.26, 0.1),
    slot(88.5, 21, 17, "back", -18, 320, 1.3, 1.2, 0.08),
  ],
  tall: [
    slot(13, 27, 22, "front", -14, -250, 2.0, 1.0, 0),
    slot(87, 75, 25, "front", 12, 220, 2.2, 0.96, 0.03),
    slot(85, 21, 18, "back", 20, 290, 1.4, 1.1, 0.05),
    slot(12, 77, 19, "back", -10, -200, 1.6, 1.06, 0.04),
    slot(24, 11, 13, "back", 14, 310, 1.2, 1.18, 0.08),
  ],
};

export function slotsFor(screen: Screen, count: number): IngredientSlot[] {
  return SLOTS[screen].slice(0, count);
}

function slot(
  x: number,
  y: number,
  size: number,
  depth: IngredientSlot["depth"],
  rotation: number,
  spin: number,
  overshoot: number,
  duration: number,
  delay: number,
): IngredientSlot {
  return { x, y, size, depth, rotation, spin, overshoot, duration, delay };
}
