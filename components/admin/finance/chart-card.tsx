import type { ReactNode } from "react";
import { cardStyle } from "@/components/admin/dashboard/figure-card";

/** Um bloco do financeiro. Com `empty`, só a frase: nada de gráfico vazio. */
export function ChartCard({
  title,
  empty,
  children,
}: {
  title: string;
  empty?: string | false;
  children: ReactNode;
}) {
  return (
    <section className={`${cardStyle} flex flex-col gap-3`}>
      <h2 className="font-semibold">{title}</h2>
      {empty ? <p className="text-muted-foreground">{empty}</p> : children}
    </section>
  );
}
