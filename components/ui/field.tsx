import type { ComponentProps } from "react";
import { FieldNote, useFieldIds, type FieldNotes } from "./field-frame";
import { Input } from "./input";

export { FieldError } from "./field-frame";

type Props = ComponentProps<"input"> & FieldNotes & { label: string };

/** Campo com nome, ajuda e erro já ligados para o leitor de tela. */
export function Field({ label, hint, error, className, ...input }: Props) {
  const { id, noteId, describedBy } = useFieldIds({ hint, error });

  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block font-semibold">
        {label}
      </label>
      <Input
        id={id}
        aria-invalid={error !== undefined}
        aria-describedby={describedBy}
        {...input}
      />
      <FieldNote id={noteId} hint={hint} error={error} />
    </div>
  );
}
