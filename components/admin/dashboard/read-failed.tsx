"use client";

import { RotateCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import wrap from "@/components/ui/wrap.module.css";

/** A falha de um bloco só: os outros continuam na tela. */
export function ReadFailed({
  text = "Não deu para ler as vendas",
}: {
  text?: string;
}) {
  const router = useRouter();
  const [isTrying, startTransition] = useTransition();

  return (
    <div role="alert" className="flex flex-col items-start gap-2">
      <p className="font-semibold text-pretty">{text}</p>
      <Button
        variant="outline"
        size="lg"
        className={`${wrap.button} aria-disabled:opacity-50`}
        // `aria-disabled` para o botão não perder o foco enquanto tenta.
        aria-disabled={isTrying}
        onClick={() => startTransition(() => router.refresh())}
      >
        <RotateCw strokeWidth={1.75} aria-hidden="true" />
        Tentar de novo
      </Button>
    </div>
  );
}
