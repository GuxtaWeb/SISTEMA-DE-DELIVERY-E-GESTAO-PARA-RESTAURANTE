"use client";

import { ArrowLeft, LogOut } from "lucide-react";
import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { startTransition, useState } from "react";
import { leaveGuard } from "@/components/admin/leave-guard";
import { Button } from "@/components/ui/button";

export type AccountProps = { email: string; logout: () => Promise<void> };

/** Quem entrou, a volta à loja e Sair: na lateral ou no botão de conta. */
export function Account({ email, logout }: AccountProps) {
  const [hasFailed, setHasFailed] = useState(false);

  // Sem isto, uma falha trocaria a tela inteira pela de erro.
  async function leave() {
    try {
      await logout();
    } catch (error) {
      unstable_rethrow(error);
      setHasFailed(true);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <p className="px-3 text-sm wrap-anywhere text-muted-foreground">
        {email}
      </p>
      {/* Outra raiz recarrega tudo: baixar a loja antes seria à toa. */}
      <Link
        href="/"
        prefetch={false}
        className="flex min-h-11 items-center gap-2.5 rounded-lg px-3 text-sm font-semibold hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2"
      >
        <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden="true" />
        Ir para a loja
      </Link>
      {/* Com mudança não salva, sair pergunta antes. */}
      <form action={() => leaveGuard.ask(() => startTransition(leave))}>
        <Button type="submit" variant="outline" size="lg" className="w-full">
          <LogOut strokeWidth={1.75} aria-hidden="true" />
          Sair
        </Button>
      </form>
      <div role="alert">
        {hasFailed && (
          <p className="px-3 text-sm font-semibold text-pretty">
            Não deu para sair. Confira a internet e tente de novo.
          </p>
        )}
      </div>
    </div>
  );
}
