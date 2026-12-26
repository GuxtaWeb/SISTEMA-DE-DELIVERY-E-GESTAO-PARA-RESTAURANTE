import { formatBRL } from "@/lib/calculations/money";
import { shareText } from "@/lib/panel/finance-text";
import type { Cents } from "@/types/order";

/** Desenho: o conteúdo para leitor de tela é a tabela que vem junto. */
export function HorizontalBars({
  items,
  totalCents,
}: {
  items: { name: string; cents: Cents; detail?: string }[];
  totalCents: Cents;
}) {
  const largest = Math.max(1, ...items.map((item) => item.cents));

  return (
    <ul aria-hidden="true" className="flex flex-col gap-3">
      {items.map(({ name, cents, detail }, position) => (
        <li key={position} className="flex flex-col gap-1">
          <p className="flex flex-wrap justify-between gap-x-4">
            <span className="min-w-0 font-semibold">{name}</span>
            <span className="flex flex-wrap gap-x-3 text-sm tabular-nums">
              {detail && <span>{detail}</span>}
              <span>{formatBRL(cents)}</span>
              <span>{shareText(cents, totalCents)}</span>
            </span>
          </p>
          {/* Sem isto, o contraste forçado apaga a cor da barra. */}
          <div className="h-2 rounded-r bg-muted forced-color-adjust-none">
            {cents > 0 && (
              <div
                className="h-full min-w-0.5 rounded-r bg-primary"
                style={{ width: `${(cents / largest) * 100}%` }}
              />
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
