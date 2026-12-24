"use client";

import { Plus } from "lucide-react";
import { useRef, type Ref } from "react";
import { FormCard } from "@/components/admin/form";
import { SortableList } from "@/components/admin/sortable-list";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field-frame";
import wrap from "@/components/ui/wrap.module.css";
import {
  alsoInText,
  hasTwoSizeGroups,
  KIND_LABEL,
  otherUsers,
  summaryText,
} from "@/lib/panel/option-groups";
import type { OptionGroupKind } from "@/types/catalog";
import type { PanelOptionGroup } from "@/types/panel";

const CREATE: [OptionGroupKind, string][] = [
  ["size", "Criar tamanhos"],
  ["extra", "Criar adicionais"],
  ["removal", "Criar retirar ingrediente"],
];

type Props = {
  /** Todos os grupos do restaurante. */
  groups: PanelOptionGroup[];
  /** Os ligados a este produto, na ordem. */
  value: string[];
  onChange: (ids: string[]) => void;
  productId?: string;
  isUnsaved: boolean;
  error?: string;
  /** Onde o erro põe o foco. */
  ref?: Ref<HTMLButtonElement>;
  onCreate: (kind: OptionGroupKind) => void;
  onEdit: (group: PanelOptionGroup) => void;
  onPick: () => void;
};

export function OptionsCard({
  groups,
  value,
  onChange,
  productId,
  isUnsaved,
  error,
  ref,
  onCreate,
  onEdit,
  onPick,
}: Props) {
  const picker = useRef<HTMLButtonElement | null>(null);
  const linked = value.flatMap(
    (id) => groups.find((group) => group.id === id) ?? [],
  );

  function unlink(id: string) {
    onChange(value.filter((other) => other !== id));
    // O botão some com a linha.
    picker.current?.focus();
  }

  return (
    <FormCard
      title="Opções"
      description="Tamanhos, adicionais e o que o cliente pode tirar. “Tirar deste produto” só desliga: o grupo continua existindo."
    >
      {linked.length > 0 && (
        <SortableList
          label="Grupos de opções do produto"
          items={linked}
          getId={(group) => group.id}
          getLabel={(group) => group.name}
          onReorder={onChange}
          renderItem={(group) => (
            <div className="wrap-anywhere">
              <p className="font-semibold">{group.name}</p>
              <p className="text-sm text-muted-foreground">
                {KIND_LABEL[group.kind]}
              </p>
              <p className="line-clamp-2 text-sm">{summaryText(group)}</p>
              <p className="text-sm text-muted-foreground">
                {alsoInText(otherUsers(group, productId))}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  size="lg"
                  className={wrap.button}
                  onClick={() => onEdit(group)}
                >
                  Editar<span className="sr-only">: {group.name}</span>
                </Button>
                <Button
                  variant="ghost"
                  size="lg"
                  className={wrap.button}
                  onClick={() => unlink(group.id)}
                >
                  Tirar deste produto
                  <span className="sr-only">: {group.name}</span>
                </Button>
              </div>
            </div>
          )}
        />
      )}
      <div role="status" className="flex flex-col gap-2 empty:hidden">
        {hasTwoSizeGroups(linked) && (
          <p className="font-semibold text-pretty">
            Há dois grupos de tamanhos neste produto: o cliente teria de
            escolher nos dois. Confira se é isso mesmo.
          </p>
        )}
        {isUnsaved && (
          <p className="font-semibold text-pretty">
            Salve o produto para as opções aparecerem na loja do jeito que estão
            aqui.
          </p>
        )}
      </div>
      {error && <FieldError>{error}</FieldError>}
      <div className="flex flex-wrap gap-2">
        {CREATE.map(([kind, label], index) => (
          <Button
            key={kind}
            ref={index === 0 ? ref : undefined}
            variant="outline"
            size="lg"
            className={wrap.button}
            onClick={() => onCreate(kind)}
          >
            <Plus strokeWidth={1.75} aria-hidden="true" />
            {label}
          </Button>
        ))}
        <Button
          ref={picker}
          variant="ghost"
          size="lg"
          className={wrap.button}
          onClick={onPick}
        >
          Usar um grupo que já existe
        </Button>
      </div>
    </FormCard>
  );
}
