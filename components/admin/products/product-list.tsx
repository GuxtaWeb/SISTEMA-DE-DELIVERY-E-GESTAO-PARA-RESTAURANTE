"use client";

import { Plus, Search } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import {
  startTransition,
  useId,
  useOptimistic,
  useState,
  type ReactNode,
} from "react";
import { ScenePot } from "@/components/admin/scene-field";
import { SortableList } from "@/components/admin/sortable-list";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { notify } from "@/components/ui/notices";
import { Switch } from "@/components/ui/switch";
import wrap from "@/components/ui/wrap.module.css";
import {
  setProductAvailable,
  setProductVisible,
  sortProducts,
} from "@/app/admin/(painel)/produtos/actions";
import { useMinute } from "@/hooks/use-minute";
import { formatBRL } from "@/lib/calculations/money";
import { orderByIds } from "@/lib/panel/categories";
import {
  foundText,
  groupByCategory,
  promoNote,
  promoState,
} from "@/lib/panel/products";
import { failedChange, trySave } from "@/lib/panel/save";
import type { PanelCategory, PanelProduct } from "@/types/panel";

type Flag = "isAvailable" | "isActive";

type Row = PanelProduct & { saving?: Partial<Record<Flag, boolean>> };

type Change = { ids: string[] } | { id: string; flag: Flag; value: boolean };

function change(rows: Row[], next: Change): Row[] {
  // Só os ids de uma categoria: as outras ficam como estavam.
  if ("ids" in next) return orderByIds(rows, next.ids);
  const { id, flag, value } = next;
  return rows.map((row) =>
    row.id === id
      ? { ...row, [flag]: value, saving: { ...row.saving, [flag]: true } }
      : row,
  );
}

export function NewProductLink({ label }: { label: string }) {
  return (
    <Link
      href="/admin/produtos/novo"
      className={buttonVariants({ size: "lg", className: wrap.button })}
    >
      <Plus strokeWidth={1.75} aria-hidden="true" />
      {label}
    </Link>
  );
}

type Props = {
  products: PanelProduct[];
  categories: PanelCategory[];
  timeZone: string;
  /** O instante do servidor: vale até o relógio da tela responder. */
  now: string;
};

export function ProductList({ products, categories, timeZone, now }: Props) {
  // Muda na hora; quando a ação termina, vale o que veio do servidor.
  const [rows, apply] = useOptimistic<Row[], Change>(products, change);
  const [query, setQuery] = useState("");
  const searchId = useId();
  const minute = useMinute() ?? new Date(now);

  function setFlag(id: string, name: string, flag: Flag, value: boolean) {
    startTransition(async () => {
      apply({ id, flag, value });
      const action =
        flag === "isAvailable" ? setProductAvailable : setProductVisible;
      const result = await trySave(() => action(id, value));
      if (!result.ok) {
        notify.failed(failedChange(`${name} não mudou.`, result.error), {
          onRetry: () => setFlag(id, name, flag, value),
        });
      }
    });
  }

  function reorder(ids: string[]) {
    startTransition(async () => {
      apply({ ids });
      const result = await trySave(() => sortProducts(ids));
      if (!result.ok) {
        notify.failed(failedChange("A ordem não foi salva.", result.error), {
          onRetry: () => reorder(ids),
        });
      }
    });
  }

  if (categories.length === 0) {
    return (
      <Empty
        title="Nenhuma categoria ainda."
        text="Todo produto fica em uma categoria. Crie a primeira, como Lanches ou Bebidas."
      >
        <Link
          href="/admin/categorias/nova"
          className={buttonVariants({ size: "lg", className: wrap.button })}
        >
          <Plus strokeWidth={1.75} aria-hidden="true" />
          Criar a primeira categoria
        </Link>
      </Empty>
    );
  }

  if (rows.length === 0) {
    return (
      <Empty
        title="Nenhum produto ainda."
        text="É o que os clientes pedem na loja."
      >
        <NewProductLink label="Criar o primeiro produto" />
      </Empty>
    );
  }

  const groups = groupByCategory(categories, rows, query);
  const found = groups.reduce((sum, group) => sum + group.products.length, 0);

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4 p-[min(0.75rem,4vw)]">
      <p className="text-pretty text-muted-foreground">
        O que está esgotado só volta quando você desliga “Esgotado hoje”: não
        volta sozinho no dia seguinte. É nesta ordem que os produtos aparecem
        na loja.
      </p>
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
          {query.trim() && foundText(found)}
        </p>
      </div>

      {found === 0 ? (
        <Empty
          title="Nenhum produto encontrado."
          text="Confira o que foi escrito ou busque por outra palavra."
        >
          <Button
            variant="outline"
            size="lg"
            className={wrap.button}
            onClick={() => {
              setQuery("");
              // O botão some: o foco volta para a busca.
              document.getElementById(searchId)?.focus();
            }}
          >
            Limpar busca
          </Button>
        </Empty>
      ) : (
        groups.map(({ category, products }) => {
          const row = (product: Row, isBare?: boolean) => (
            <ProductRow
              product={product}
              category={category}
              timeZone={timeZone}
              now={minute}
              isBare={isBare}
              onChange={(flag, value) =>
                setFlag(product.id, product.name, flag, value)
              }
            />
          );

          return (
            <CategorySection key={category.id} category={category}>
              {query.trim() ? (
                // Na busca a lista é um recorte: não há ordem para arrastar.
                <ul className="flex flex-col gap-2">
                  {products.map((product) => (
                    <li key={product.id}>{row(product)}</li>
                  ))}
                </ul>
              ) : (
                <SortableList
                  label={`Produtos de ${category.name}`}
                  items={products}
                  getId={(product) => product.id}
                  getLabel={(product) => product.name}
                  onReorder={reorder}
                  renderItem={(product) => row(product, true)}
                />
              )}
            </CategorySection>
          );
        })
      )}
    </div>
  );
}

function Empty({
  title,
  text,
  children,
}: {
  title: string;
  text: string;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto max-w-sm px-5 py-16 text-center">
      <p className="text-lg font-semibold text-balance">{title}</p>
      <p className="mt-1 mb-5 text-pretty text-muted-foreground">{text}</p>
      {children}
    </div>
  );
}

function CategorySection({
  category: { name, isActive },
  children,
}: {
  category: PanelCategory;
  children: ReactNode;
}) {
  const id = useId();

  return (
    <section aria-labelledby={id} className="flex flex-col gap-2">
      <div>
        <h2 id={id} className="text-lg font-semibold wrap-anywhere">
          {name}
        </h2>
        {!isActive && (
          <p className="text-sm text-pretty text-muted-foreground">
            Categoria escondida: os clientes não veem estes produtos
          </p>
        )}
      </div>
      {children}
    </section>
  );
}

function ProductRow({
  product,
  category,
  timeZone,
  now,
  isBare,
  onChange,
}: {
  product: Row;
  category: PanelCategory;
  timeZone: string;
  now: Date;
  /** Dentro da lista que arrasta, a moldura é dela. */
  isBare?: boolean;
  onChange: (flag: Flag, value: boolean) => void;
}) {
  const { id, kind, name, photo, sceneId, badge, saving } = product;
  const nameId = useId();
  const isPromo = promoState(product, now) === "running";
  const note = promoNote(product, now, timeZone);

  const summary = (
    <>
      {photo ? (
        <Image
          src={photo.src}
          alt=""
          width={photo.width}
          height={photo.height}
          sizes="4rem"
          className="size-16 shrink-0 rounded-md bg-muted object-contain"
        />
      ) : (
        <ScenePot
          sceneId={sceneId ?? category.sceneId}
          className="w-16 shrink-0 rounded-md"
        />
      )}
      <span className="min-w-0 wrap-anywhere">
        <span
          id={nameId}
          className="block font-semibold underline underline-offset-4"
        >
          {name}
        </span>{" "}
        <span className="block">
          {isPromo ? (
            <>
              <s className="text-muted-foreground">
                <span className="sr-only">De </span>
                {formatBRL(product.priceCents)}
              </s>{" "}
              <span className="font-semibold">
                <span className="sr-only">por </span>
                {formatBRL(product.promoPriceCents!)}
              </span>
            </>
          ) : (
            formatBRL(product.priceCents)
          )}
        </span>{" "}
        {note && (
          <span className="block text-sm text-muted-foreground">{note}</span>
        )}
        {kind === "combo" && <Chip>Combo</Chip>}
        {badge && <Chip>{badge}</Chip>}
      </span>
    </>
  );

  return (
    // O grupo diz de qual produto são as chaves.
    <div
      role="group"
      aria-labelledby={nameId}
      className={
        isBare ? undefined : "rounded-lg border bg-card p-3 text-card-foreground"
      }
    >
      <Link
        href={
          kind === "simple"
            ? `/admin/produtos/${id}`
            : `/admin/promocoes/combos/${id}`
        }
        className="flex min-h-11 items-center gap-3 rounded-md focus-visible:outline-2 max-[19rem]:flex-col max-[19rem]:items-start"
      >
        {summary}
      </Link>
      <Switch
        label="Esgotado hoje"
        checked={!product.isAvailable}
        isSaving={saving?.isAvailable}
        onCheckedChange={(isSoldOut) => onChange("isAvailable", !isSoldOut)}
        className="mt-2"
      />
      <Switch
        label="Aparece no cardápio"
        checked={product.isActive}
        isSaving={saving?.isActive}
        onCheckedChange={(isActive) => onChange("isActive", isActive)}
        className="mt-1"
      />
    </div>
  );
}

function Chip({ children }: { children: ReactNode }) {
  return (
    <span className="mt-1 mr-1 inline-block rounded-full border border-input px-2 text-sm font-semibold">
      {children}
    </span>
  );
}
