import type { HexColor, ScenePalette } from "./scenes";

export type LegibilityCheck = { pair: string; ratio: number; minimum: number };

/** Contraste da WCAG: 1 é invisível, 21 é preto no branco. */
export function contrastRatio(a: HexColor, b: HexColor): number {
  const [darker, lighter] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (lighter + 0.05) / (darker + 0.05);
}

/** Todos os pares de cor que carregam texto em uma cena. */
export function checkLegibility(palette: ScenePalette): LegibilityCheck[] {
  const { stage, backdrop, ink, muted, accent, accentInk } = palette;
  return [
    { pair: "Título no palco", ratio: contrastRatio(ink, stage), minimum: 7 },
    { pair: "Apoio no palco", ratio: contrastRatio(muted, stage), minimum: 4.5 },
    {
      pair: "Destaque no palco",
      ratio: contrastRatio(accent, stage),
      minimum: 4.5,
    },
    {
      pair: "Texto no botão",
      ratio: contrastRatio(accentInk, accent),
      minimum: 4.5,
    },
    {
      pair: "Cabeçalho no fundo",
      ratio: contrastRatio(ink, backdrop),
      minimum: 4.5,
    },
  ];
}

function luminance(color: HexColor): number {
  const [red, green, blue] = [1, 3, 5].map((start) => {
    const channel = parseInt(color.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}
