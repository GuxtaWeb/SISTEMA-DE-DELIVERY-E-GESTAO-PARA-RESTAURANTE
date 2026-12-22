import type { ReactNode } from "react";

type Props = { label: ReactNode; value: ReactNode; className?: string };

/** Nome, pontilhado e valor: a linha do cardápio impresso e da comanda. */
export function LeaderLine({ label, value, className = "" }: Props) {
  return (
    <div className={`flex items-baseline gap-3 ${className}`}>
      {label}
      <span
        aria-hidden="true"
        className="min-w-4 flex-1 -translate-y-[0.3em] border-b-2 border-dotted border-current/35"
      />
      <span className="tabular-nums">{value}</span>
    </div>
  );
}
