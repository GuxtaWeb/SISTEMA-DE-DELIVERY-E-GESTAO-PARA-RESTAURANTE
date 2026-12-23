"use client";

import { useEffect, useLayoutEffect, useState } from "react";
import { useCatalog } from "@/hooks/use-catalog";
import { cartStore } from "@/lib/cart/browser-cart";
import { countItems, removeMissing } from "@/lib/cart/cart";

/** Tira do carrinho o que saiu do cardápio e conta à pessoa o que aconteceu. */
export function MissingItemsNotice() {
  const { catalog, checked } = useCatalog(false);
  const [count, setCount] = useState(0);

  useEffect(() => {
    // Só o cardápio conferido para este carrinho diz o que saiu.
    if (!catalog || !checked) return;
    // Fica para depois: no modo estrito, a limpeza de baixo roda logo na
    // montagem e apagaria a contagem.
    const timer = setTimeout(() => {
      const cart = cartStore.get();
      if (cart !== checked) return;
      const kept = removeMissing(cart, catalog.products);
      if (kept === cart) return;
      cartStore.update(() => kept);
      setCount((total) => total + countItems(cart) - countItems(kept));
    });
    return () => clearTimeout(timer);
  }, [catalog, checked]);

  // O Next guarda a página como estava: na próxima visita o aviso já foi lido.
  useLayoutEffect(() => () => setCount(0), []);

  // A região fica sempre no lugar para o leitor de tela anunciar o que entrar.
  return (
    <div role="status">
      {count > 0 && (
        <p className="my-4 rounded-lg bg-accent px-4 py-3 text-sm font-semibold text-accent-foreground">
          {count === 1
            ? "Tiramos 1 item que saiu do cardápio."
            : `Tiramos ${count} itens que saíram do cardápio.`}
        </p>
      )}
    </div>
  );
}
