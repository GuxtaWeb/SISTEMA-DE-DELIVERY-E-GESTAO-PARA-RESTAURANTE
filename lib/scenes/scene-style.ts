import type { CSSProperties } from "react";
import type { ScenePalette } from "./scenes";

/** Variáveis que pintam tudo o que estiver dentro do elemento. */
export function sceneStyle(palette: ScenePalette): CSSProperties {
  return {
    "--scene-stage": palette.stage,
    "--scene-backdrop": palette.backdrop,
    "--scene-glow": palette.glow,
    "--scene-ink": palette.ink,
    "--scene-muted": palette.muted,
    "--scene-accent": palette.accent,
    "--scene-accent-ink": palette.accentInk,
    "--food-light": palette.food.light,
    "--food-base": palette.food.base,
    "--food-dark": palette.food.dark,
  } as CSSProperties;
}
