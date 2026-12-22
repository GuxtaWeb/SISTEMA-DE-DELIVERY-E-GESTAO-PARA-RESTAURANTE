import type { ReactNode } from "react";

type Props = { title: string; text: string; children: ReactNode };

export function BoardSection({ title, text, children }: Props) {
  return (
    <section className="mt-20 border-t pt-8 sm:mt-28">
      <div className="grid gap-x-10 gap-y-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <h2 className="font-display text-3xl leading-none">{title}</h2>
        <p className="max-w-[62ch] text-muted-foreground">{text}</p>
      </div>
      <div className="mt-8">{children}</div>
    </section>
  );
}
