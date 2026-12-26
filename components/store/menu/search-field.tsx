"use client";

import { Search, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { SEARCH_FIELD_ID } from "@/config/navigation";

/** Espera a pessoa parar de digitar antes de mexer na lista. */
const PAUSE = 140;

type Props = { query: string; onSearch: (query: string) => void };

/** Busca do cardápio. Quem manda é o endereço; o campo só acompanha. */
export function SearchField({ query, onSearch }: Props) {
  const field = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    if (window.location.hash === `#${SEARCH_FIELD_ID}`) field.current?.focus();
    return () => clearTimeout(timer.current);
  }, []);

  // A busca mudou sem ser pela digitação: um link, ou "limpar tudo".
  useEffect(() => {
    if (field.current && document.activeElement !== field.current) {
      field.current.value = query;
    }
  }, [query]);

  function searchSoon(typed: string) {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => onSearch(typed), PAUSE);
  }

  function clear() {
    clearTimeout(timer.current);
    if (field.current) field.current.value = "";
    onSearch("");
    field.current?.focus();
  }

  return (
    <form
      role="search"
      onSubmit={(event) => {
        event.preventDefault();
        // Fecha o teclado do celular e mostra o resultado.
        field.current?.blur();
      }}
      className="relative text-foreground"
    >
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-5 size-5 max-[19rem]:left-[16px] max-[19rem]:size-[28px] -translate-y-1/2 text-muted-foreground"
        strokeWidth={1.75}
      />
      <input
        ref={field}
        id={SEARCH_FIELD_ID}
        type="search"
        aria-label="Buscar no cardápio"
        placeholder="Prato ou ingrediente"
        defaultValue={query}
        onChange={(event) => searchSoon(event.target.value)}
        autoComplete="off"
        enterKeyHint="search"
        className="h-14 w-full rounded-full border border-[color-mix(in_oklab,var(--scene-ink)_65%,transparent)] bg-background bg-clip-padding pr-14 pl-13 text-base text-ellipsis max-[19rem]:pr-[52px] max-[19rem]:pl-[52px] outline-scene-ink placeholder:text-muted-foreground focus-visible:outline-3 focus-visible:outline-offset-2 [&::-webkit-search-cancel-button]:hidden"
      />
      {query && (
        <button
          type="button"
          aria-label="Limpar a busca"
          onClick={clear}
          className="absolute top-1 right-1 grid size-12 max-[19rem]:w-[48px] cursor-pointer place-items-center rounded-full hover:bg-muted"
        >
          <X className="size-5" strokeWidth={1.75} />
        </button>
      )}
    </form>
  );
}
