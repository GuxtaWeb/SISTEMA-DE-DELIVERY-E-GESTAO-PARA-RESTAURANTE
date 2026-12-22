import type { LineTotals } from "@/lib/calculations/order-totals";
import type { OptionGroupKind, Product } from "./catalog";
import type { Cents } from "./order";

export type ChosenOption = { optionId: string; quantity: number };

/**
 * O que a pessoa escolheu, sem nome nem preço: esses vêm sempre do cardápio,
 * para o carrinho guardado no aparelho nunca mostrar valor velho.
 */
export type CartItem = {
  productId: string;
  options: ChosenOption[];
  note: string;
  quantity: number;
};

export type Cart = CartItem[];

export type CartOptionView = {
  id: string;
  name: string;
  kind: OptionGroupKind;
  priceCents: Cents;
  quantity: number;
};

/** Um item do carrinho já casado com o cardápio de agora. */
export type CartLine = {
  key: string;
  /** Lugar no carrinho guardado: é o que o link de editar leva. */
  position: number;
  item: CartItem;
  product: Product;
  options: CartOptionView[];
  /** O que impede este item de ser pedido, ou null. */
  problem: "unavailable" | "options_changed" | null;
  totals: LineTotals;
};
