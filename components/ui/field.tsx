import { CircleAlert } from "lucide-react";
import { useId, type ComponentProps, type ReactNode } from "react";
import { Input } from "./input";

type Props = ComponentProps<"input"> & {
  label: string;
  /** Ajuda embaixo do campo. Dá lugar ao erro. */
  hint?: ReactNode;
  error?: string;
};

/** Campo com nome, ajuda e erro já ligados para o leitor de tela. */
export function Field({ label, hint, error, className, ...input }: Props) {
  const id = useId();
  const note = error ?? hint;

  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block font-semibold">
        {label}
      </label>
      <Input
        id={id}
        aria-invalid={error !== undefined}
        aria-describedby={note ? `${id}-nota` : undefined}
        {...input}
      />
      {note && (
        <div
          id={`${id}-nota`}
          className="mt-1.5 text-sm text-pretty text-muted-foreground"
        >
          {error ? <FieldError>{error}</FieldError> : hint}
        </div>
      )}
    </div>
  );
}

export function FieldError({ children }: { children: ReactNode }) {
  return (
    <p className="flex animate-roll items-start gap-1.5 text-sm font-semibold text-pretty text-destructive">
      <CircleAlert className="mt-0.5 size-4 shrink-0" strokeWidth={2} />
      {children}
    </p>
  );
}
