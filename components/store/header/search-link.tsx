"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import type { MouseEvent } from "react";
import { buttonVariants } from "@/components/ui/button";
import { SEARCH_FIELD_ID, searchHref } from "@/config/navigation";

/** Leva à busca do cardápio. Já no cardápio, só põe o cursor no campo. */
export function SearchLink() {
  function focusField(event: MouseEvent) {
    const field = document.getElementById(SEARCH_FIELD_ID);
    // O Next guarda as páginas anteriores escondidas: o campo pode ser de uma.
    if (!field?.checkVisibility()) return;
    if (event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    field.focus();
  }

  return (
    <Link
      href={searchHref}
      onClick={focusField}
      aria-label="Buscar no cardápio"
      className={buttonVariants({
        variant: "bare",
        size: "icon-lg",
        className: "max-[19rem]:w-[max(44px,14vw)]",
      })}
    >
      <Search strokeWidth={1.75} />
    </Link>
  );
}
