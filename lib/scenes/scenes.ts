export type HexColor = `#${string}`;

export type ScenePalette = {
  /** Piso e área de texto. */
  stage: HexColor;
  /** Parede atrás do prato. */
  backdrop: HexColor;
  /** Luz que a comida joga na cena. */
  glow: HexColor;
  /** Títulos. */
  ink: HexColor;
  /** Textos de apoio. */
  muted: HexColor;
  /** Botão principal e etiqueta. */
  accent: HexColor;
  /** Texto sobre o destaque. */
  accentInk: HexColor;
  /** O que está no tacho, da parte iluminada à sombra. */
  food: { light: HexColor; base: HexColor; dark: HexColor };
};

export type Scene = {
  name: string;
  /** Orienta o dono na hora de escolher a cena. */
  goodFor: string;
  palette: ScenePalette;
};

export const scenes = {
  brasa: {
    name: "Brasa",
    goodFor: "Carnes, lanches e assados",
    palette: {
      stage: "#170B07",
      backdrop: "#6E1E0A",
      glow: "#FF7A2B",
      ink: "#FFF0DF",
      muted: "#E3BFA6",
      accent: "#FF8A3D",
      accentInk: "#241005",
      food: { light: "#FFB65C", base: "#E2521B", dark: "#8E1F06" },
    },
  },
  milho: {
    name: "Milho",
    goodFor: "Massas, queijos e salgados",
    palette: {
      stage: "#FFC42E",
      backdrop: "#FFB01F",
      glow: "#FFF1B8",
      ink: "#3A1204",
      muted: "#6A3310",
      accent: "#9E1F08",
      accentInk: "#FFF4E0",
      food: { light: "#FFF3B0", base: "#FFD13B", dark: "#E08A00" },
    },
  },
  couve: {
    name: "Couve",
    goodFor: "Saladas e vegetarianos",
    palette: {
      stage: "#0B2015",
      backdrop: "#14532E",
      glow: "#7DBB57",
      ink: "#F1F6DF",
      muted: "#B9D0AE",
      accent: "#FF93A5",
      accentInk: "#3A0614",
      food: { light: "#CBE58A", base: "#4E9A3C", dark: "#1B4F22" },
    },
  },
  goiaba: {
    name: "Goiaba",
    goodFor: "Doces e frutas",
    palette: {
      stage: "#FF9AA4",
      backdrop: "#F97C8B",
      glow: "#FFE0DA",
      ink: "#4B0A1E",
      muted: "#6E1A32",
      accent: "#0E4F34",
      accentInk: "#F1F6DF",
      food: { light: "#FFC2C0", base: "#EE4F69", dark: "#A81538" },
    },
  },
  acai: {
    name: "Açaí",
    goodFor: "Açaí e sobremesas geladas",
    palette: {
      stage: "#180A24",
      backdrop: "#45196B",
      glow: "#A768DC",
      ink: "#F8EDFF",
      muted: "#CDB4E2",
      accent: "#FFC42E",
      accentInk: "#2A1204",
      food: { light: "#B98AE0", base: "#5B2288", dark: "#260B3D" },
    },
  },
  mare: {
    name: "Maré",
    goodFor: "Peixes e bebidas",
    palette: {
      stage: "#06202E",
      backdrop: "#0B4F6C",
      glow: "#5CC3D3",
      ink: "#EAF8F7",
      muted: "#A9CDD6",
      accent: "#FFA24A",
      accentInk: "#2B1200",
      food: { light: "#FFD08A", base: "#F07F2E", dark: "#A63C0C" },
    },
  },
} satisfies Record<string, Scene>;

export type SceneId = keyof typeof scenes;

export const sceneIds = Object.keys(scenes) as SceneId[];
