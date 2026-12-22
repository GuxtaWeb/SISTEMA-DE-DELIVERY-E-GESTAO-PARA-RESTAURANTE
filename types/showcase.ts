import type { SceneId } from "@/lib/scenes/scenes";
import type { Picture } from "./catalog";

export type SlideIngredient = {
  image: Picture;
  /** Ajustes opcionais sobre a vaga que o banner escolhe pela ordem. */
  scale?: number;
  rotation?: number;
};

export type SlideLink = { label: string; href: string };

/**
 * Um slide do banner é só dado: a animação lê isto e não muda de um para
 * outro. Na Fase 5 o dono cadastra os dele pelo painel.
 */
export type Slide = {
  id: string;
  sceneId: SceneId;
  eyebrow: string;
  /** Uma ou duas linhas curtas. */
  title: string[];
  description: string;
  image: Picture;
  /** Do mais importante ao menos: em telas pequenas os últimos saem. */
  ingredients: SlideIngredient[];
  /** Migalhas que voam junto: semente, farelo, folha, gota de calda. */
  particles: Picture[];
  primary: SlideLink;
  secondary: SlideLink | null;
};
