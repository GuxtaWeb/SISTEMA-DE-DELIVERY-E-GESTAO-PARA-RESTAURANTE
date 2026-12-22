import type { Cart, CartItem, ChosenOption } from "@/types/cart";
import { MAX_NOTE_LENGTH, MAX_QUANTITY } from "./cart";

/** Muda quando o formato mudar: carrinho antigo é descartado em vez de quebrar. */
const VERSION = 1;

export function serializeCart(cart: Cart): string {
  return JSON.stringify({ version: VERSION, items: cart });
}

/**
 * O que está no aparelho pode ter sido editado ou vir de uma versão antiga.
 * Feito à mão para o Zod não entrar no JavaScript inicial da loja.
 */
export function parseCart(stored: string | null): Cart {
  if (!stored) return [];
  try {
    const data: unknown = JSON.parse(stored);
    if (!isRecord(data) || data.version !== VERSION) return [];
    if (!Array.isArray(data.items)) return [];
    return data.items.filter(isCartItem).map(trim);
  } catch {
    return [];
  }
}

function trim(item: CartItem): CartItem {
  return {
    ...item,
    note: item.note.slice(0, MAX_NOTE_LENGTH),
    quantity: Math.min(item.quantity, MAX_QUANTITY),
  };
}

function isCartItem(value: unknown): value is CartItem {
  return (
    isRecord(value) &&
    typeof value.productId === "string" &&
    typeof value.note === "string" &&
    isPositiveInteger(value.quantity) &&
    Array.isArray(value.options) &&
    value.options.every(isChosenOption)
  );
}

function isChosenOption(value: unknown): value is ChosenOption {
  return (
    isRecord(value) &&
    typeof value.optionId === "string" &&
    isPositiveInteger(value.quantity)
  );
}

function isPositiveInteger(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) > 0;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
