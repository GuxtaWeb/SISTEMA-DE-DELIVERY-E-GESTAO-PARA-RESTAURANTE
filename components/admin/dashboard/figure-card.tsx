import type { ReactNode } from "react";

export const cardStyle =
  "min-w-0 rounded-lg border bg-card p-[min(0.75rem,4vw)] wrap-anywhere";

/** Colunas que caem para uma só com a tela estreita ou a letra grande. */
export const gridStyle =
  "grid grid-cols-[repeat(auto-fit,minmax(min(11rem,100%),1fr))] gap-2";

export function FigureCard({
  label,
  note,
  children,
}: {
  label: string;
  note?: string;
  children: ReactNode;
}) {
  return (
    <li className={cardStyle}>
      <p className="text-sm text-muted-foreground">{label}</p>
      {children}
      {note && <p className="text-sm text-muted-foreground">{note}</p>}
    </li>
  );
}
