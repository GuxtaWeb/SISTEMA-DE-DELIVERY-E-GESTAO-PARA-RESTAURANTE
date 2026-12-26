"use client";

import { Search } from "lucide-react";
import { useId, useState } from "react";
import { PanelDialog } from "@/components/admin/products/panel-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import wrap from "@/components/ui/wrap.module.css";
import { matchesSearch, searchText } from "@/lib/catalog/search";
import { foundText } from "@/lib/panel/products";
import type { PanelCategory, PanelProduct } from "@/types/panel";

/** Escolher um produto do cardápio, com busca por nome ou categoria. */
export function MenuPicker({
  title,
  action,
  emptyText,
  products,
  categories,
  priceOf,
  onPick,
  onClose,
}: {
  title: string;
  /** O texto do botão de cada linha. */
  action: string;
  emptyText: string;
  products: PanelProduct[];
  categories: PanelCategory[];
  priceOf: (product: PanelProduct) => string;
  onPick: (id: string) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const searchId = useId();
  const found = products.filter((product) => {
    const category = categories.find(({ id }) => id === product.categoryId);
    return matchesSearch(
      searchText([product.name, category?.name ?? ""]),
      query,
    );
  });

  return (
    <PanelDialog open onClose={onClose} title={title}>
      <div className="flex flex-col gap-3 p-[min(1rem,4vw)]">
        <div>
          <label htmlFor={searchId} className="mb-1.5 block font-semibold">
            Buscar produto
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted-foreground"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <Input
              id={searchId}
              type="search"
              autoComplete="off"
              enterKeyHint="search"
              placeholder="Nome ou categoria"
              className="pl-10"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          <p role="status" className="sr-only">
            {query.trim() && foundText(found.length)}
          </p>
        </div>
        {found.length === 0 ? (
          <p className="text-pretty">
            {products.length === 0 ? emptyText : "Nenhum produto encontrado."}
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {found.map((product) => (
              <li
                key={product.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3"
              >
                <div className="min-w-0 wrap-anywhere">
                  <p className="font-semibold">{product.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {priceOf(product)}
                    {!product.isActive && ", escondido"}
                    {!product.isAvailable && ", esgotado hoje"}
                  </p>
                </div>
                <Button
                  size="lg"
                  className={wrap.button}
                  onClick={() => onPick(product.id)}
                >
                  {action}
                  <span className="sr-only">: {product.name}</span>
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </PanelDialog>
  );
}
