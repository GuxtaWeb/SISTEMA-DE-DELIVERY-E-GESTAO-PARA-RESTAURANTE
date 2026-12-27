"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import { startTransition, useId, useOptimistic } from "react";
import { ScenePot } from "@/components/admin/scene-field";
import { SortableList } from "@/components/admin/sortable-list";
import { buttonVariants } from "@/components/ui/button";
import { notify } from "@/components/ui/notices";
import { Switch } from "@/components/ui/switch";
import wrap from "@/components/ui/wrap.module.css";
import {
  setCategoryVisible,
  sortCategories,
} from "@/app/admin/(painel)/categorias/actions";
import { orderByIds, productCountText } from "@/lib/panel/categories";
import { failedChange, trySave } from "@/lib/panel/save";
import type { PanelCategory } from "@/types/panel";

type Row = PanelCategory & { isSaving?: boolean };

type Change = { ids: string[] } | { id: string; isActive: boolean };

function change(rows: Row[], next: Change): Row[] {
  if ("ids" in next) return orderByIds(rows, next.ids);
  return rows.map((row) =>
    row.id === next.id
      ? { ...row, isActive: next.isActive, isSaving: true }
      : row,
  );
}

export function NewCategoryLink({ label }: { label: string }) {
  return (
    <Link
      href="/admin/categorias/nova"
      className={buttonVariants({ size: "lg", className: wrap.button })}
    >
      <Plus strokeWidth={1.75} aria-hidden="true" />
      {label}
    </Link>
  );
}

export function CategoryList({ categories }: { categories: PanelCategory[] }) {
  // Muda na hora; quando a ação termina, vale o que veio do servidor.
  const [rows, apply] = useOptimistic<Row[], Change>(categories, change);

  function reorder(ids: string[]) {
    startTransition(async () => {
      apply({ ids });
      const result = await trySave(() => sortCategories(ids));
      if (!result.ok) {
        notify.failed(failedChange("A ordem não foi salva.", result.error), {
          onRetry: () => reorder(ids),
        });
      }
    });
  }

  function setVisible(id: string, name: string, isActive: boolean) {
    startTransition(async () => {
      apply({ id, isActive });
      const result = await trySave(() => setCategoryVisible(id, isActive));
      if (!result.ok) {
        notify.failed(failedChange(`${name} não mudou.`, result.error), {
          onRetry: () => setVisible(id, name, isActive),
        });
      }
    });
  }

  if (rows.length === 0) {
    return (
      <div className="mx-auto max-w-sm px-5 py-16 text-center">
        <p className="text-lg font-semibold text-balance">
          Nenhuma categoria ainda.
        </p>
        <p className="mt-1 mb-5 text-pretty text-muted-foreground">
          Elas separam o cardápio. Crie a primeira, como Lanches ou Bebidas.
        </p>
        <NewCategoryLink label="Criar a primeira categoria" />
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-3 p-[min(0.75rem,4vw)]">
      <p className="text-pretty text-muted-foreground">
        É nesta ordem que as categorias aparecem na loja.
      </p>
      <SortableList
        label="Categorias"
        items={rows}
        getId={(row) => row.id}
        getLabel={(row) => row.name}
        onReorder={reorder}
        renderItem={(row) => (
          <CategoryRow
            category={row}
            onVisibleChange={(isActive) => setVisible(row.id, row.name, isActive)}
          />
        )}
      />
    </div>
  );
}

function CategoryRow({
  category: { id, name, sceneId, isActive, isSaving, productCount },
  onVisibleChange,
}: {
  category: Row;
  onVisibleChange: (isActive: boolean) => void;
}) {
  const nameId = useId();

  return (
    // O grupo diz de qual categoria é a chave.
    <div role="group" aria-labelledby={nameId}>
      <Link
        href={`/admin/categorias/${id}`}
        className="flex min-h-11 items-center gap-3 rounded-md focus-visible:outline-2 max-[19rem]:flex-col max-[19rem]:items-start"
      >
        <ScenePot sceneId={sceneId} className="w-16 shrink-0 rounded-md" />
        <span className="min-w-0 wrap-anywhere">
          <span
            id={nameId}
            className="block font-semibold underline underline-offset-4"
          >
            {name}
          </span>{" "}
          <span className="block text-sm text-muted-foreground">
            {productCountText(productCount)}
          </span>
        </span>
      </Link>
      <Switch
        label="Aparece no cardápio"
        checked={isActive}
        isSaving={isSaving}
        onCheckedChange={onVisibleChange}
        className="mt-1"
      />
    </div>
  );
}
