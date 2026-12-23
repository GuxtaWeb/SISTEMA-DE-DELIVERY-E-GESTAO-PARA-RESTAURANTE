import type { ReactNode } from "react";

/** Um assunto da comanda: o título e as linhas de detalhe. */
export function Fact({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div>
      <p className="font-semibold text-pretty wrap-anywhere">{title}</p>
      {children}
    </div>
  );
}

export function Detail({ children }: { children: ReactNode }) {
  return (
    <p className="text-sm text-pretty wrap-anywhere text-muted-foreground">
      {children}
    </p>
  );
}
