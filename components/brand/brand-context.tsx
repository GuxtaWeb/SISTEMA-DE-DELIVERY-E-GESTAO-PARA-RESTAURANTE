"use client";

import { createContext, useContext, type ReactNode } from "react";
import { brand as reserve } from "@/config/brand";
import type { Brand } from "@/types/restaurant";

/*
 * A marca para o que também aparece em componente de cliente, como o cabeçalho
 * da tela de erro, que não pode ler o banco. O layout da loja a entrega.
 */
const BrandContext = createContext<Brand>({
  name: reserve.name,
  description: reserve.description,
  logo: null,
});

export function BrandProvider({
  brand,
  children,
}: {
  brand: Brand;
  children: ReactNode;
}) {
  return <BrandContext value={brand}>{children}</BrandContext>;
}

export const useBrand = () => useContext(BrandContext);
