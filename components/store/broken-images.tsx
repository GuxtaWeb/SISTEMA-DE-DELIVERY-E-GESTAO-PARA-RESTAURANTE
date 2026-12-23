"use client";

import { useEffect } from "react";

/**
 * Marca a foto que não baixou, para o CSS esconder o ícone quebrado. O erro de
 * imagem não sobe na árvore: só dá para ouvir todas de um lugar na captura.
 */
export function BrokenImages() {
  useEffect(() => {
    function check({ type, target }: Event) {
      if (!(target instanceof HTMLImageElement)) return;
      // O banner e o prato trocam o endereço no mesmo <img>: carregou, volta.
      target.toggleAttribute("data-broken", type === "error");
    }

    document.addEventListener("error", check, true);
    document.addEventListener("load", check, true);
    // As que falharam antes de a página ganhar vida. A preguiçosa que ainda não
    // começou não tem currentSrc nem está completa.
    for (const image of document.images) {
      if (image.complete && image.currentSrc && image.naturalWidth === 0) {
        image.toggleAttribute("data-broken", true);
      }
    }
    return () => {
      document.removeEventListener("error", check, true);
      document.removeEventListener("load", check, true);
    };
  }, []);

  return null;
}
