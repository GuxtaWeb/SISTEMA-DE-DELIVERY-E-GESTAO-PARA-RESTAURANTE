"use client";

import { useSearchParams } from "next/navigation";

const PARAM = "pedido";

/**
 * O pedido aberto fica na URL, sem ida ao servidor: o voltar do celular fecha o
 * detalhe e recarregar o mantém.
 */
export function useSelectedNumber() {
  const value = useSearchParams().get(PARAM);

  return {
    number: value === null ? null : Number(value),
    open(number: number, isSwitching: boolean) {
      const url = `?${PARAM}=${number}`;
      // Trocar de um pedido para outro não empilha: um voltar fecha.
      // Só o nosso campo: com os campos internos dele no estado, o Next acha que
      // a mudança é dele e não atualiza o useSearchParams.
      if (isSwitching) {
        const { openedOrder } = window.history.state ?? {};
        window.history.replaceState({ openedOrder }, "", url);
      } else window.history.pushState({ openedOrder: true }, "", url);
    },
    close() {
      // Quem chegou pelo endereço não tem para onde voltar dentro do painel.
      if (window.history.state?.openedOrder) window.history.back();
      else window.history.replaceState(null, "", window.location.pathname);
    },
  };
}
