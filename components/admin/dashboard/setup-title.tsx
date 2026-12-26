"use client";

import { useSearchParams } from "next/navigation";
import { useLayoutEffect, useRef, type ReactNode } from "react";
import {
  asksForSetup,
  enterSetup,
  withoutSetup,
} from "@/lib/panel/setup-spot";

/** O título da lista do que falta, aonde o "Ver o que falta" leva. */
export function SetupTitle({
  id,
  children,
}: {
  id: string;
  children: ReactNode;
}) {
  const title = useRef<HTMLHeadingElement>(null);
  const isAsked = asksForSetup(useSearchParams());

  // De layout: o Next o desliga na tela que esconde, e religa ao mostrar.
  useLayoutEffect(() => {
    const show = () => {
      title.current?.focus({ preventScroll: true });
      title.current?.scrollIntoView({ block: "start" });
    };
    const leave = enterSetup(show);
    let isGone = false;
    // Depois do Next, que ao trocar de tela sobe a página até o topo.
    if (isAsked)
      queueMicrotask(() => {
        if (isGone) return;
        show();
        // O pedido vale uma vez: voltar ou recarregar não puxa para a lista.
        const url = withoutSetup(window.location.href);
        if (url) window.history.replaceState(null, "", url);
      });

    return () => {
      isGone = true;
      leave();
    };
  }, [isAsked]);

  return (
    <h2
      ref={title}
      id={id}
      tabIndex={-1}
      className="scroll-mt-4 rounded-md text-lg font-semibold focus-visible:outline-2 focus-visible:outline-offset-4"
    >
      {children}
    </h2>
  );
}
