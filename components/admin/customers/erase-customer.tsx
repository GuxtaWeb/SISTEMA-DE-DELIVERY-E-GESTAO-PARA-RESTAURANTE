"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { eraseCustomer } from "@/app/admin/(painel)/clientes/actions";
import { FormCard } from "@/components/admin/form";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { notify } from "@/components/ui/notices";
import wrap from "@/components/ui/wrap.module.css";
import { ERASE_NO_ANSWER, orderCountText } from "@/lib/panel/customer-text";
import { trySave } from "@/lib/panel/save";

type Props = { id: string; name: string; ordersTotal: number };

export function EraseCustomer({ id, name, ordersTotal }: Props) {
  const router = useRouter();
  const [isAsking, setIsAsking] = useState(false);
  const [isErasing, setIsErasing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function erase() {
    setIsErasing(true);
    setError(null);
    const result = await trySave(() => eraseCustomer(id), ERASE_NO_ANSWER);
    setIsErasing(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setIsAsking(false);
    notify.saved("Dados do cliente apagados");
    // No lugar desta: o voltar não leva a uma ficha que não existe.
    router.replace("/admin/clientes");
  }

  return (
    <>
      <FormCard
        title="Apagar os dados do cliente"
        description="Para quando a pessoa pedir. Os pedidos ficam, sem dizer de quem eram."
      >
        <Button
          variant="ghost"
          size="lg"
          className={`${wrap.button} w-fit text-destructive`}
          aria-haspopup="dialog"
          onClick={() => {
            setError(null);
            setIsAsking(true);
          }}
        >
          <Trash2 strokeWidth={1.75} aria-hidden="true" />
          Apagar dados
        </Button>
      </FormCard>

      <ConfirmDialog
        open={isAsking}
        onOpenChange={setIsAsking}
        title={`Apagar os dados de ${name}?`}
        cancelLabel="Manter dados"
        confirmLabel="Apagar dados"
        busyLabel="Apagando…"
        isDestructive
        isBusy={isErasing}
        error={error}
        onConfirm={erase}
      >
        <p>
          <strong>Some:</strong> o nome, o telefone, os endereços e as
          observações escritas nos pedidos.
        </p>
        <p>
          <strong>Fica:</strong> {keptText(ordersTotal)}
        </p>
        <p>Não dá para desfazer.</p>
      </ConfirmDialog>
    </>
  );
}

function keptText(orders: number): string {
  if (orders === 0) return "nada, porque não há pedido.";
  const kept = orderCountText(orders);
  return orders === 1
    ? `${kept}, com itens, valores e datas, sem dizer de quem era. O financeiro não muda. Esse pedido não poderá ser reaberto.`
    : `${kept}, com itens, valores e datas, sem dizer de quem eram. O financeiro não muda. Esses pedidos não poderão ser reabertos.`;
}
