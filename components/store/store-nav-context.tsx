"use client";

import { createContext, useContext, type ReactNode } from "react";
import { plainNav, type StoreNav } from "@/lib/catalog/store-nav";

/*
 * Os caminhos da loja para o cabeçalho, o menu do celular, o rodapé e o carrinho
 * vazio, que também aparecem onde não dá para ler o banco, como na tela de erro.
 * O layout da loja os entrega.
 */
const StoreNavContext = createContext<StoreNav>(plainNav());

export function StoreNavProvider({
  nav,
  children,
}: {
  nav: StoreNav;
  children: ReactNode;
}) {
  return <StoreNavContext value={nav}>{children}</StoreNavContext>;
}

export const useStoreNav = () => useContext(StoreNavContext);
