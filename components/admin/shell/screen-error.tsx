"use client";

import { RotateCw } from "lucide-react";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";

/** Um tablet sem ninguém por perto precisa voltar sozinho. */
const RETRY_MS = 30_000;

/** A tela que não abriu, dentro ou fora da moldura. Sem nada do painel. */
export function ScreenError({ retry }: { retry: () => void }) {
  useEffect(() => {
    const timer = setInterval(retry, RETRY_MS);
    return () => clearInterval(timer);
  }, [retry]);

  return (
    <div role="alert" className="mx-auto max-w-sm px-5 py-16 text-center">
      <p className="text-lg font-semibold text-balance">
        Não conseguimos abrir esta tela.
      </p>
      <p className="mt-1 text-pretty text-muted-foreground">
        Confira a internet. Vamos tentar de novo sozinhos.
      </p>
      <Button size="lg" className="mt-5" onClick={retry}>
        <RotateCw strokeWidth={1.75} aria-hidden="true" />
        Tentar de novo
      </Button>
    </div>
  );
}
