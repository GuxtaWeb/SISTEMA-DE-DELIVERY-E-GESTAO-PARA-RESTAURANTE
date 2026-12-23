import { useEffect, useRef } from "react";
import type { CartView } from "@/hooks/use-cart";

/**
 * Quem tira um item pelo teclado perde o botão que tinha o foco. Devolve a ref
 * da moldura que passa a recebê-lo.
 */
export function useFocusAfterRemoval({ status, lines }: CartView) {
  const frame = useRef<HTMLDivElement>(null);
  const count =
    status === "ready" ? lines.length : status === "empty" ? 0 : null;
  const previous = useRef(count);

  useEffect(() => {
    const before = previous.current;
    previous.current = count;
    if (before === null || count === null || count >= before) return;
    // Foco fora daqui, como na gaveta aberta por cima, fica onde está.
    const active = document.activeElement;
    if (active === document.body || frame.current?.contains(active)) {
      frame.current?.focus({ preventScroll: true });
    }
  }, [count]);

  return frame;
}
