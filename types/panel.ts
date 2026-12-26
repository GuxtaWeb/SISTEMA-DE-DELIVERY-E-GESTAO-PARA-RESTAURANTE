import type { SceneId } from "@/lib/scenes/scenes";
import type { OptionGroupKind } from "./catalog";
import type { Cents } from "./order";
import type { OperationMode } from "./restaurant";

/**
 * O que toda ação que salva no painel devolve. O erro é um texto pronto para a
 * tela; `field` diz em que campo do formulário ele aparece. Sem `field`, vale
 * para o cadastro inteiro: a entrada venceu, a internet caiu.
 */
export type SaveResult<Field extends string = never, Data = null> =
  | { ok: true; data: Data }
  | { ok: false; error: string; field?: Field };

/** Abrir e fechar a loja. "setup": falta cadastro, e tentar de novo não adianta. */
export type ModeResult = SaveResult<"setup", OperationMode>;

/** As pastas de foto do bucket `cardapio`. */
export type PhotoFolder = "produtos" | "opcoes" | "banner" | "marca";

/** A foto como o cadastro a guarda: caminho no bucket e medidas. */
export type PhotoRef = { path: string; width: number; height: number };

/** A categoria como o painel a mostra, escondida ou não. */
export type PanelCategory = {
  id: string;
  slug: string;
  name: string;
  description: string;
  sceneId: SceneId;
  isActive: boolean;
  productCount: number;
  /** Slides do banner que só levam a ela: sem ela, somem da loja. */
  slideCount: number;
};

/** O produto ou combo como o painel o mostra, escondido ou não. */
export type PanelProduct = {
  id: string;
  slug: string;
  kind: "simple" | "combo";
  categoryId: string;
  name: string;
  description: string;
  /** null usa o visual da categoria. */
  sceneId: SceneId | null;
  photo: (PhotoRef & { src: string }) | null;
  priceCents: Cents;
  promoPriceCents: Cents | null;
  /** Instantes ISO; sem limite é null. */
  promoStartsAt: string | null;
  promoEndsAt: string | null;
  badge: string | null;
  isActive: boolean;
  isAvailable: boolean;
  isFeatured: boolean;
  isBestSeller: boolean;
  /** Na ordem em que aparecem. */
  groupIds: string[];
  /** O que o combo reúne, na ordem; vazio no produto simples. */
  comboItems: { productId: string; quantity: number }[];
  /** Combos de que faz parte. */
  comboNames: string[];
  /** Slides do banner que levam a ele. */
  slideCount: number;
};

/** Uma foto solta do slide: ingrediente ou migalha. */
export type PanelSlidePiece = PhotoRef & { src: string };

/** O slide do banner como o painel o mostra, ligado ou não. */
export type PanelSlide = {
  id: string;
  sceneId: SceneId;
  eyebrow: string;
  title: string[];
  description: string;
  photo: (PhotoRef & { src: string }) | null;
  /** Null: o destino é só a categoria, ou o produto foi apagado. */
  productId: string | null;
  categoryId: string | null;
  primaryLabel: string;
  secondaryLabel: string | null;
  ingredients: {
    photo: PanelSlidePiece;
    scale: number | null;
    rotation: number | null;
  }[];
  particles: PanelSlidePiece[];
  isActive: boolean;
};

export type PanelOption = {
  id: string;
  name: string;
  priceCents: Cents;
  maxQuantity: number;
  isAvailable: boolean;
  photo: (PhotoRef & { src: string }) | null;
};

export type PanelOptionGroup = {
  id: string;
  name: string;
  kind: OptionGroupKind;
  minSelect: number;
  maxSelect: number;
  options: PanelOption[];
  /** Quem usa o grupo, combos também, na ordem da lista. */
  products: { id: string; name: string }[];
};
