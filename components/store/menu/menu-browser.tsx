"use client";

import { useRef, useState, type ReactNode } from "react";
import { AddressReader } from "@/components/store/address-reader";
import { CartButton } from "@/components/store/header/cart-button";
import { PaperEdge } from "@/components/store/paper-edge";
import { Button } from "@/components/ui/button";
import wrap from "@/components/ui/wrap.module.css";
import {
  filterMenu,
  noFilters,
  readFilters,
  writeFilters,
  type MenuEntry,
  type MenuFilters,
} from "@/lib/catalog/menu-filter";
import { MenuChips, ToggleChip } from "./menu-chips";
import { MenuStage } from "./menu-stage";
import type { MenuTopics } from "./menu-topics";
import styles from "./menu-browser.module.css";
import { SearchField } from "./search-field";

type Props = {
  topics: MenuTopics;
  /** Os cards vêm prontos do servidor; aqui só se escolhe quais aparecem. */
  items: { entry: MenuEntry; card: ReactNode }[];
  header: ReactNode;
  status: ReactNode;
};

/**
 * O cardápio e seus filtros. Quem manda neles é o endereço da página, para
 * voltar, recarregar e mandar o link para alguém funcionarem.
 */
export function MenuBrowser({ topics, items, header, status }: Props) {
  const [filters, setFilters] = useState(noFilters);
  const results = useRef<HTMLDivElement>(null);
  const { all, offers, categories } = topics;
  const chosen = categories.find(({ key }) => key === filters.category);
  const active = chosen ?? (filters.onlyOffers ? offers : all);

  const entries = items.map(({ entry }) => entry);
  const shownIds = filterMenu(entries, filters).map(({ id }) => id);
  const sections = categories
    .map((category) => ({
      category,
      shown: items.filter(
        ({ entry }) =>
          entry.categorySlug === category.key && shownIds.includes(entry.id),
      ),
    }))
    .filter(({ shown }) => shown.length > 0);

  function filtersIn(address: URLSearchParams) {
    const slugs = categories.map(({ key }) => key);
    return readFilters(address, slugs);
  }

  function change(next: Partial<MenuFilters>) {
    // Do endereço, e não de `filters`: a busca espera a pessoa parar de digitar, e
    // nesse meio-tempo outro filtro pode ter mudado.
    const now = filtersIn(new URLSearchParams(window.location.search));
    const changed = { ...now, ...next };
    setFilters(changed);
    const address = writeFilters(changed);
    window.history.replaceState(
      null,
      "",
      address ? `?${address}` : window.location.pathname,
    );
  }

  function changeCategory(category: string | null) {
    change({ category });
    // Quem estava no fim da lista vê a nova desde o começo.
    const top = results.current?.getBoundingClientRect().top ?? 0;
    if (top < 0) results.current?.scrollIntoView({ block: "start" });
  }

  function clearAll() {
    // No iPhone, tocar em um botão não tira o cursor do campo de busca, e ele
    // só acompanha o endereço quando ninguém está digitando.
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    change(noFilters);
  }

  return (
    <>
      <AddressReader onRead={(address) => setFilters(filtersIn(address))} />
      <MenuStage
        topics={[all, offers, ...categories]}
        active={active}
        header={header}
        status={status}
      >
        <SearchField
          query={filters.query}
          onSearch={(query) => change({ query })}
        />
      </MenuStage>
      <PaperEdge side="top" className="text-background" />
      <div
        data-top-bar
        className={`${styles.bar} sticky top-0 z-30 border-b border-foreground/8 bg-background`}
      >
        <div className="lg:section lg:flex lg:items-center lg:justify-between lg:gap-4">
          <MenuChips
            categories={categories}
            active={filters.category}
            onChange={changeCategory}
          />
          <div className={`${styles.cart} hidden shrink-0 lg:block`}>
            <CartButton />
          </div>
        </div>
      </div>
      {/* Ao trocar de categoria a lista para a 4rem do topo: com mais que a
          altura da barra de categorias, ela se soltaria. */}
      <div ref={results} className="section scroll-mt-[calc(3.25rem-var(--header))] pt-3 pb-20 sm:pb-28">
        <div className="flex flex-wrap items-center gap-x-4 sm:gap-x-7">
          <p
            role="status"
            className="mr-auto text-sm text-muted-foreground sm:text-base"
          >
            {shownIds.length} {shownIds.length === 1 ? "opção" : "opções"}
          </p>
          {/* Ligado por um link antigo, continua à vista para desligar. */}
          {(filters.onlyOffers || entries.some(({ hasOffer }) => hasOffer)) && (
            <ToggleChip
              isOn={filters.onlyOffers}
              onClick={() => change({ onlyOffers: !filters.onlyOffers })}
            >
              Promoções
            </ToggleChip>
          )}
          <ToggleChip
            isOn={filters.onlyAvailable}
            onClick={() => change({ onlyAvailable: !filters.onlyAvailable })}
          >
            Disponíveis
          </ToggleChip>
        </div>
        {sections.map(({ category, shown }) => (
          <section
            key={category.key}
            aria-labelledby={`secao-${category.key}`}
            className={
              chosen
                ? "pt-6"
                : "pt-10 not-first-of-type:mt-4 lg:grid lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-10 lg:pt-14"
            }
          >
            <div className={chosen ? "sr-only" : ""}>
              <div className="lg:sticky lg:top-28">
                <h2
                  id={`secao-${category.key}`}
                  className="font-display text-[1.75rem]/[1.1] text-balance lg:text-[2.1rem]/[1.08]"
                >
                  {category.title}
                </h2>
                {category.text && (
                  <p className="mt-1 text-pretty text-muted-foreground lg:mt-2">
                    {category.text}
                  </p>
                )}
              </div>
            </div>
            <ul className="mt-8 grid gap-x-6 gap-y-8 sm:grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] sm:gap-y-12 lg:mt-3">
              {shown.map(({ entry, card }) => (
                <li key={entry.id}>{card}</li>
              ))}
            </ul>
          </section>
        ))}
        {sections.length === 0 && (
          <NothingFound
            query={filters.query}
            elsewhere={
              filterMenu(entries, { ...noFilters, query: filters.query }).length
            }
            onSearchAll={() => change({ ...noFilters, query: filters.query })}
            onClear={clearAll}
          />
        )}
      </div>
    </>
  );
}

type NothingFoundProps = {
  query: string;
  /** Quantos pratos a mesma busca acha sem os outros filtros. */
  elsewhere: number;
  onSearchAll: () => void;
  onClear: () => void;
};

function NothingFound({
  query,
  elsewhere,
  onSearchAll,
  onClear,
}: NothingFoundProps) {
  const isElsewhere = query !== "" && elsewhere > 0;

  return (
    <div className="mx-auto max-w-md py-20 text-center">
      <p className="font-display text-2xl/tight text-balance wrap-anywhere">
        {query ? `Nada com “${query}” por aqui` : "Nada com esses filtros agora"}
      </p>
      <p className="mt-2 mb-6 text-muted-foreground">
        {isElsewhere
          ? `No resto do cardápio tem ${elsewhere === 1 ? "1 opção" : `${elsewhere} opções`}.`
          : "Tente outra palavra ou veja tudo o que tem hoje."}
      </p>
      <Button
        size="lg"
        onClick={isElsewhere ? onSearchAll : onClear}
        className={wrap.button}
      >
        {isElsewhere ? "Procurar em tudo" : "Ver o cardápio inteiro"}
      </Button>
    </div>
  );
}
