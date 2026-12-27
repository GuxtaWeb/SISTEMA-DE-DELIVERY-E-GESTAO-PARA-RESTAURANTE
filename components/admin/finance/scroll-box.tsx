"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/** Só é parada do teclado quando há o que rolar para o lado. */
export function ScrollBox({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [scrolls, setScrolls] = useState(false);

  useEffect(() => {
    const outer = box.current!;
    const observer = new ResizeObserver(() =>
      setScrolls(outer.scrollWidth > outer.clientWidth),
    );
    observer.observe(outer);
    if (outer.firstElementChild) observer.observe(outer.firstElementChild);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={box}
      // O nome da tabela é o `caption`: aqui, só o que a caixa faz.
      {...(scrolls && {
        role: "region",
        "aria-label": "Tabela que rola para o lado",
        tabIndex: 0,
      })}
      className="overflow-x-auto focus-visible:outline-2"
    >
      {children}
    </div>
  );
}
