import { formatBRL } from "@/lib/calculations/money";
import { BoardSection } from "./board-section";

export function TypeSection() {
  return (
    <BoardSection
      title="Letras"
      text="Uma fonte para falar alto e outra para explicar. Os algarismos têm a mesma largura, para preços alinharem em coluna."
    >
      <div className="grid gap-10 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div>
          <p className="text-sm text-muted-foreground">Dela Gothic One</p>
          <p className="mt-3 font-display text-5xl leading-[1.08] sm:text-7xl">
            Pão, coração, açaí e limão
          </p>
        </div>
        <div>
          <p className="text-sm text-muted-foreground">Figtree</p>
          <p className="mt-3 text-lg/relaxed">
            Descrições, formulários, avisos e todo o painel. Lê bem em 16 px na
            tela de um celular simples, sob sol.
          </p>
          <dl className="mt-5 max-w-xs tabular-nums">
            {[1111, 8888, 123456].map((cents) => (
              <div key={cents} className="flex justify-between border-b py-2">
                <dt className="text-muted-foreground">Exemplo de valor</dt>
                <dd className="font-semibold">{formatBRL(cents)}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </BoardSection>
  );
}
