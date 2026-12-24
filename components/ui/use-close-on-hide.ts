"use client";

import { useEffect, useLayoutEffect, useRef } from "react";

/**
 * A tela escondida pelo Activity continua montada: o que abre por cima (diálogo,
 * lista) precisa fechar, ou estaria aberto na volta.
 */
export function useCloseOnHide(close: () => void) {
  const latest = useRef(close);
  const isHidden = useRef(false);

  useEffect(() => {
    latest.current = close;
  });

  useLayoutEffect(() => {
    isHidden.current = false;
    return () => {
      isHidden.current = true;
      // Em desenvolvimento o React desliga e religa os efeitos na sequência.
      queueMicrotask(() => isHidden.current && latest.current());
    };
  }, []);
}
