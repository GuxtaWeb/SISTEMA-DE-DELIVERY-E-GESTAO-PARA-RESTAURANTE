"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { notify } from "@/components/ui/notices";
import { useCloseOnHide } from "@/components/ui/use-close-on-hide";
import wrap from "@/components/ui/wrap.module.css";
import { deleteOptionGroup } from "@/app/admin/(painel)/produtos/option-group-actions";
import { KIND_LABEL, summaryText } from "@/lib/panel/option-groups";
import { trySave } from "@/lib/panel/save";
import type { PanelOptionGroup } from "@/types/panel";
import { PanelDialog } from "./panel-dialog";

/** Os grupos que este produto ainda não usa. */
export function GroupPicker({
  groups,
  onPick,
  onClose,
}: {
  groups: PanelOptionGroup[];
  onPick: (id: string) => void;
  onClose: () => void;
}) {
  const [asked, setAsked] = useState<PanelOptionGroup | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useCloseOnHide(onClose);

  async function remove(id: string) {
    setIsDeleting(true);
    setError(null);
    const result = await trySave(() => deleteOptionGroup(id));
    setIsDeleting(false);
    if (!result.ok) return setError(result.error);
    setAsked(null);
    notify.saved("Grupo apagado");
  }

  return (
    <PanelDialog open onClose={onClose} title="Usar um grupo que já existe">
      <div className="flex flex-col gap-3 p-[min(1rem,4vw)]">
        {groups.length === 0 ? (
          <p className="text-pretty">
            Não há outro grupo para usar. Crie um neste produto.
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {groups.map((group) => (
              <li key={group.id} className="rounded-lg border p-3">
                <div className="wrap-anywhere">
                  <h3 className="font-semibold">{group.name}</h3>
                  <p className="text-sm text-muted-foreground">
                    {KIND_LABEL[group.kind]}
                  </p>
                  <p className="line-clamp-3 text-sm">{summaryText(group)}</p>
                  <p className="text-sm text-muted-foreground">
                    {group.products.length
                      ? `Usado por ${group.products.map(({ name }) => name).join(", ")}`
                      : "Nenhum produto usa"}
                  </p>
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Button
                    size="lg"
                    className={wrap.button}
                    onClick={() => onPick(group.id)}
                  >
                    Usar neste produto
                    <span className="sr-only">: {group.name}</span>
                  </Button>
                  {group.products.length === 0 && (
                    <Button
                      variant="ghost"
                      size="lg"
                      className={`${wrap.button} text-destructive`}
                      onClick={() => {
                        setError(null);
                        setAsked(group);
                      }}
                    >
                      Apagar
                      <span className="sr-only">: {group.name}</span>
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <ConfirmDialog
        open={asked !== null}
        onOpenChange={(open) => !open && setAsked(null)}
        title={`Apagar o grupo ${asked?.name ?? ""}?`}
        cancelLabel="Manter grupo"
        confirmLabel="Apagar grupo"
        busyLabel="Apagando…"
        isDestructive
        isBusy={isDeleting}
        error={error}
        onConfirm={() => asked && remove(asked.id)}
      >
        <p>As opções dele saem junto. Os pedidos antigos não mudam.</p>
      </ConfirmDialog>
    </PanelDialog>
  );
}
