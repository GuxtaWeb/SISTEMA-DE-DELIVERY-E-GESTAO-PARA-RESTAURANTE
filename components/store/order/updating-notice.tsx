import { RefreshCw } from "lucide-react";

/**
 * Selo discreto. O lugar fica reservado, para nada pular, e não é anunciado:
 * quem ouve a página só precisa saber quando a etapa muda.
 */
export function UpdatingNotice({ isUpdating }: { isUpdating: boolean }) {
  return (
    <p
      aria-hidden={!isUpdating}
      className={`flex h-8 items-center justify-end gap-2 text-sm text-muted-foreground transition-opacity duration-240 ${isUpdating ? "opacity-100" : "opacity-0"}`}
    >
      <RefreshCw
        aria-hidden="true"
        strokeWidth={1.75}
        className={`size-4 ${isUpdating ? "motion-safe:animate-spin" : ""}`}
      />
      Atualizando…
    </p>
  );
}
