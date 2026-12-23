import type { SceneId } from "@/lib/scenes/scenes";
import type { Cents } from "./order";

/** Imagem com medidas conhecidas, para a página não pular quando ela chega. */
export type Picture = { src: string; width: number; height: number };

export type Category = {
  id: string;
  slug: string;
  name: string;
  description: string;
  sceneId: SceneId;
};

/** Tamanho escolhe um; adicional soma; "sem" retira um ingrediente. */
export type OptionGroupKind = "size" | "extra" | "removal";

export type ProductOption = {
  id: string;
  name: string;
  /** O que soma ao preço do produto. */
  priceCents: Cents;
  /** Quantas vezes a mesma opção pode entrar. */
  maxQuantity: number;
  isAvailable: boolean;
  /** Ingrediente que cai no prato, ou salta dele, quando a escolha muda. */
  image: Picture | null;
};

export type OptionGroup = {
  id: string;
  kind: OptionGroupKind;
  name: string;
  /** Zero deixa o grupo opcional. */
  minSelect: number;
  maxSelect: number;
  options: ProductOption[];
};

export type ComboItem = { productId: string; quantity: number };

export type Product = {
  id: string;
  slug: string;
  categoryId: string;
  name: string;
  description: string;
  sceneId: SceneId;
  /** Null mostra o tacho ilustrado. */
  image: Picture | null;
  /** O menor preço. Tamanhos somam sobre ele. */
  priceCents: Cents;
  /** Preço promocional em vigor, ou null quando não há promoção. */
  promoPriceCents: Cents | null;
  badge: string | null;
  /** Falso continua no cardápio, mas não dá para pedir. */
  isAvailable: boolean;
  isFeatured: boolean;
  isBestSeller: boolean;
  optionGroups: OptionGroup[];
  /** Vazio em produtos simples. */
  comboItems: ComboItem[];
};

export type Catalog = { categories: Category[]; products: Product[] };
