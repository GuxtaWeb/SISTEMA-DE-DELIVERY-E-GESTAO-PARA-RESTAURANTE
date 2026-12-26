import type { ReactNode } from "react";

type Props = { label: ReactNode; value: ReactNode; className?: string };

/**
 * Nome, pontilhado e valor: a linha do cardápio impresso e da comanda. Com a
 * letra muito grande, o valor desce quando não cabe ao lado.
 */
export function LeaderLine({ label, value, className = "" }: Props) {
  return (
    <div className={`flex items-baseline gap-3 max-[19rem]:flex-wrap max-[19rem]:wrap-anywhere ${className}`}>
      {label}
      <span
        aria-hidden="true"
        className="min-w-4 flex-1 -translate-y-[0.3em] border-b-2 border-dotted border-current/35"
      />
      <span className="tabular-nums max-[19rem]:ml-auto max-[19rem]:text-right">{value}</span>
    </div>
  );
}
