"use client";

import { Minus, Plus, Search, Trash2 } from "lucide-react";
import { useId, useImperativeHandle, useRef, useState, type Ref } from "react";
import { FormCard } from "@/components/admin/form";
import { PanelDialog } from "@/components/admin/products/panel-dialog";
import { SortableList } from "@/components/admin/sortable-list";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCloseOnHide } from "@/components/ui/use-close-on-hide";
import wrap from "@/components/ui/wrap.module.css";
import { formatBRL } from "@/lib/calculations/money";
import { viewPrice } from "@/lib/catalog/price-view";
import { matchesSearch, searchText } from "@/lib/catalog/search";
import { toStoreProduct } from "@/lib/panel/combos";
import { orderByIds } from "@/lib/panel/categories";
import { foundText } from "@/lib/panel/products";
import { announce } from "@/lib/utils/announce";
import {
  COMBO_ITEMS_MAX,
  COMBO_QUANTITY_MAX,
  type ComboForm,
} from "@/lib/validations/combo";
import type { PanelCategory, PanelProduct } from "@/types/panel";

type Items = ComboForm["items"];

type Props = {
  value: Items;
  onChange: (items: Items) => void;
  /** O cardápio inteiro: só os produtos simples entram num combo. */
  products: PanelProduct[];
  categories: PanelCategory[];
  now: Date | null;
  warnings: string[];
  error?: string;
  ref?: Ref<{ focus: () => void }>;
};

export function ComboItemsField({
  value,
  onChange,
  products,
  categories,
  now,
  warnings,
  error,
  ref,
}: Props) {
  const errorId = useId();
  const addButton = useRef<HTMLButtonElement>(null);
  const [isPicking, setIsPicking] = useState(false);
  useCloseOnHide(() => setIsPicking(false));
  useImperativeHandle(ref, () => ({
    focus: () => addButton.current?.focus(),
  }));

  const find = (id: string) => products.find((product) => product.id === id);
  const nameOf = (id: string) => find(id)?.name ?? "Produto apagado";
  const priceOf = (product: PanelProduct) =>
    formatBRL(viewPrice(toStoreProduct(product, categories, now)).cents);
  const chosen = new Set(value.map(({ productId }) => productId));
  const isFull = value.length >= COMBO_ITEMS_MAX;

  function setQuantity(productId: string, quantity: number) {
    if (quantity < 1 || quantity > COMBO_QUANTITY_MAX) return;
    onChange(
      value.map((item) =>
        item.productId === productId ? { ...item, quantity } : item,
      ),
    );
    announce(`${nameOf(productId)}: ${quantity}`);
  }

  function remove(productId: string) {
    onChange(value.filter((item) => item.productId !== productId));
    announce(`${nameOf(productId)} saiu do combo`);
    // A linha some: o foco vai para um lugar que continua.
    addButton.current?.focus();
  }

  return (
    <FormCard title="Produtos do combo">
      {value.length === 0 ? (
        <p className="text-pretty text-muted-foreground">
          Nenhum produto escolhido.
        </p>
      ) : (
        <SortableList
          label="Produtos do combo"
          items={value}
          getId={(item) => item.productId}
          getLabel={(item) => nameOf(item.productId)}
          onReorder={(ids) =>
            onChange(
              orderByIds(
                value.map((item) => ({ ...item, id: item.productId })),
                ids,
              ).map(({ productId, quantity }) => ({ productId, quantity })),
            )
          }
          renderItem={({ productId, quantity }) => {
            const product = find(productId);
            const name = nameOf(productId);
            return (
              <div className="wrap-anywhere">
                <p className="font-semibold">{name}</p>
                {product && (
                  <p className="text-sm text-muted-foreground">
                    {priceOf(product)} cada
                  </p>
                )}
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <div
                    role="group"
                    aria-label={`Quantidade de ${name}`}
                    className="flex items-center gap-1"
                  >
                    <Button
                      variant="outline"
                      size="icon-lg"
                      className={`${wrap.icon} aria-disabled:opacity-40`}
                      aria-label={`Diminuir a quantidade de ${name}`}
                      aria-disabled={quantity <= 1 || undefined}
                      onClick={() => setQuantity(productId, quantity - 1)}
                    >
                      <Minus strokeWidth={2} aria-hidden="true" />
                    </Button>
                    <span className="min-w-8 text-center font-semibold tabular-nums">
                      {quantity}
                    </span>
                    <Button
                      variant="outline"
                      size="icon-lg"
                      className={`${wrap.icon} aria-disabled:opacity-40`}
                      aria-label={`Aumentar a quantidade de ${name}`}
                      aria-disabled={
                        quantity >= COMBO_QUANTITY_MAX || undefined
                      }
                      onClick={() => setQuantity(productId, quantity + 1)}
                    >
                      <Plus strokeWidth={2} aria-hidden="true" />
                    </Button>
                  </div>
                  <Button
                    variant="ghost"
                    size="lg"
                    className={`${wrap.button} text-destructive`}
                    onClick={() => remove(productId)}
                  >
                    <Trash2 strokeWidth={1.75} aria-hidden="true" />
                    Tirar
                    <span className="sr-only">: {name}</span>
                  </Button>
                </div>
              </div>
            );
          }}
        />
      )}

      {warnings.length > 0 && (
        <ul className="flex flex-col gap-1 rounded-lg border border-input p-3 font-semibold text-pretty wrap-anywhere">
          {warnings.map((warning, index) => (
            <li key={index}>{warning}</li>
          ))}
        </ul>
      )}
      {error && (
        <p
          id={errorId}
          role="alert"
          className="text-sm font-semibold text-destructive"
        >
          {error}
        </p>
      )}
      {isFull && (
        <p className="text-sm text-muted-foreground">
          O combo leva até {COMBO_ITEMS_MAX} produtos diferentes.
        </p>
      )}
      <Button
        ref={addButton}
        variant="outline"
        size="lg"
        className={`${wrap.button} w-fit aria-disabled:opacity-40`}
        aria-disabled={isFull || undefined}
        aria-describedby={error ? errorId : undefined}
        onClick={() => !isFull && setIsPicking(true)}
      >
        <Plus strokeWidth={1.75} aria-hidden="true" />
        Adicionar produto
      </Button>

      {isPicking && (
        <ItemPicker
          products={products.filter(
            ({ id, kind }) => kind === "simple" && !chosen.has(id),
          )}
          categories={categories}
          priceOf={priceOf}
          onPick={(productId) => {
            onChange([...value, { productId, quantity: 1 }]);
            announce(`${nameOf(productId)} entrou no combo`);
            setIsPicking(false);
          }}
          onClose={() => setIsPicking(false)}
        />
      )}
    </FormCard>
  );
}

function ItemPicker({
  products,
  categories,
  priceOf,
  onPick,
  onClose,
}: {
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
    <PanelDialog open onClose={onClose} title="Adicionar produto ao combo">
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
            {products.length === 0
              ? "Não há outro produto para adicionar."
              : "Nenhum produto encontrado."}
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
                  Adicionar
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
