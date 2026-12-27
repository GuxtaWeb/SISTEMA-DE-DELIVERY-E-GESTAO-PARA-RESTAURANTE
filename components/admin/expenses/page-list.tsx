"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * Os itens de uma página. Trocada a página, a lista volta ao começo e recebe o
 * foco: quem tocou em "Próxima" estava no fim dela.
 */
export function PageList({
  label,
  page,
  children,
}: {
  label: string;
  page: number;
  children: ReactNode;
}) {
  const list = useRef<HTMLUListElement>(null);
  const last = useRef(page);

  useEffect(() => {
    if (last.current === page) return;
    last.current = page;
    list.current?.scrollIntoView();
    list.current?.focus({ preventScroll: true });
  }, [page]);

  return (
    <ul
      ref={list}
      tabIndex={-1}
      aria-label={label}
      className="flex scroll-mt-3 flex-col gap-2 outline-none"
    >
      {children}
    </ul>
  );
}
