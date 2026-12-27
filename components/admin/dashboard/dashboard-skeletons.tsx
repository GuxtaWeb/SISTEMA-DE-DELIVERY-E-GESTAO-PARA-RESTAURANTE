import type { ReactNode } from "react";

export function DashboardFrame({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4 p-[min(0.75rem,4vw)] wrap-anywhere">
      {children}
    </div>
  );
}

export function BlockSkeleton({
  className,
  text = "Carregando as vendas",
}: {
  className: string;
  text?: string;
}) {
  return (
    <div>
      <p className="sr-only">{text}</p>
      <div aria-hidden="true" className={`rounded-lg bg-muted ${className}`} />
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <DashboardFrame>
      <BlockSkeleton className="h-24" />
      <BlockSkeleton className="h-64" />
    </DashboardFrame>
  );
}
