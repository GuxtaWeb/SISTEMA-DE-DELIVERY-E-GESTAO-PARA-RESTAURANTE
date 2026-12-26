"use client";

import { Copy } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import wrap from "@/components/ui/wrap.module.css";
import { announce } from "@/lib/utils/announce";

/** O código à vista e o botão que o copia. */
export function CopyCode({ code }: { code: string }) {
  const codeRef = useRef<HTMLParagraphElement>(null);
  const [result, setResult] = useState("");

  async function copy() {
    let message = "Código copiado";
    try {
      // Sem https, o navegador nem tem a área de transferência.
      await navigator.clipboard.writeText(code);
    } catch {
      window.getSelection()?.selectAllChildren(codeRef.current!);
      message = "Código selecionado. Agora use Copiar.";
    }
    setResult(message);
    announce(message);
  }

  return (
    <div>
      <p className="mb-1 text-sm font-semibold">Pix copia e cola</p>
      <p
        ref={codeRef}
        className="rounded-lg border border-input bg-card p-4 text-sm break-all select-all"
      >
        {code}
      </p>
      <Button size="lg" onClick={copy} className={`mt-3 w-full ${wrap.button}`}>
        <Copy aria-hidden="true" strokeWidth={1.75} />
        Copiar código
      </Button>
      <p className="mt-2 min-h-5 text-center text-sm font-semibold">{result}</p>
    </div>
  );
}
