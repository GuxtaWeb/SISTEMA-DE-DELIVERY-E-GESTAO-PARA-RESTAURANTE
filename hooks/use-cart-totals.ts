"use client";

import { useSyncExternalStore } from "react";
import { quoteDelivery } from "@/lib/calculations/delivery";
import { savedCep } from "@/lib/cart/browser-cart";
import { priceCart } from "@/lib/cart/cart-lines";
import type { CartLine } from "@/types/cart";
import type { DeliveryArea } from "@/types/restaurant";

/** O CEP que a pessoa já informou nesta loja, ou vazio. */
export function useSavedCep(): string {
  return useSyncExternalStore(savedCep.subscribe, savedCep.get, () => "");
}

/** Quanto está dando, com a entrega quando o CEP já diz o valor dela. */
export function useCartTotals(lines: CartLine[], delivery: DeliveryArea) {
  const cep = useSavedCep();
  const quote = cep ? quoteDelivery(delivery, { cep, neighborhood: "" }) : null;
  const served = quote?.status === "served" ? quote : null;

  return { totals: priceCart(lines, served?.feeCents ?? 0), quote, served };
}
