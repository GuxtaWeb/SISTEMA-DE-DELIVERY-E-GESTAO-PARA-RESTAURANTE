import { CircleAlert } from "lucide-react";
import { useId, type ReactNode } from "react";

export type FieldNotes = {
  label: ReactNode;
  /** Ajuda embaixo do campo. Dá lugar ao erro. */
  hint?: ReactNode;
  error?: string;
};

/** Os ids que ligam nome, ajuda e erro ao controle. */
export function useFieldIds({ hint, error }: Omit<FieldNotes, "label">) {
  const id = useId();
  const noteId = `${id}-nota`;

  return {
    id,
    labelId: `${id}-nome`,
    noteId,
    describedBy: (error ?? hint) ? noteId : undefined,
  };
}

export function FieldNote({
  id,
  hint,
  error,
}: {
  id: string;
  hint?: ReactNode;
  error?: string;
}) {
  if (!(error ?? hint)) return null;

  return (
    <div
      id={id}
      className="mt-1.5 text-sm text-pretty text-muted-foreground"
    >
      {error ? <FieldError>{error}</FieldError> : hint}
    </div>
  );
}

export function FieldError({ children }: { children: ReactNode }) {
  return (
    <p className="flex animate-roll items-start gap-1.5 text-sm font-semibold text-pretty text-destructive">
      <CircleAlert
        className="mt-0.5 size-4 shrink-0"
        strokeWidth={2}
        aria-hidden="true"
      />
      {children}
    </p>
  );
}
