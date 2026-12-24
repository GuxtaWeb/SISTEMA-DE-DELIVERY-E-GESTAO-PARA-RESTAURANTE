"use client";

import { useLayoutEffect, useRef, type ComponentProps } from "react";
import { announce } from "@/lib/utils/announce";
import { FieldNote, useFieldIds, type FieldNotes } from "./field-frame";
import { inputStyles } from "./input";
import { lettersLeft } from "./letters-left";

type Props = ComponentProps<"textarea"> & FieldNotes & { label: string };

/** Texto de várias linhas, que cresce com o que se escreve. */
export function TextAreaField({
  label,
  hint,
  error,
  className,
  ref,
  onInput,
  ...textarea
}: Props) {
  const { id, noteId, describedBy } = useFieldIds({ hint, error });
  const own = useRef<HTMLTextAreaElement | null>(null);
  const counter = useRef<HTMLParagraphElement>(null);
  const countId = `${id}-letras`;
  const { maxLength } = textarea;

  /** Direto no DOM: o register do react-hook-form muda o valor sem avisar. */
  function fit() {
    const field = own.current;
    if (!field) return null;
    field.style.height = "auto";
    // Escondido pelo Activity, tudo mede zero.
    if (field.scrollHeight > 0) {
      const border = field.offsetHeight - field.clientHeight;
      field.style.height = `${field.scrollHeight + border}px`;
    }
    const left = lettersLeft(field.value.length, maxLength);
    if (counter.current) counter.current.textContent = left?.text ?? "";
    return left;
  }

  useLayoutEffect(() => {
    fit();
  });

  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block font-semibold">
        {label}
      </label>
      <textarea
        id={id}
        ref={(node) => {
          own.current = node;
          if (typeof ref === "function") return ref(node);
          if (ref) ref.current = node;
        }}
        rows={3}
        className={`${inputStyles} block min-h-24 resize-none py-3`}
        aria-invalid={error !== undefined}
        aria-describedby={
          [describedBy, maxLength && countId].filter(Boolean).join(" ") ||
          undefined
        }
        onInput={(event) => {
          onInput?.(event);
          const left = fit();
          // Só em dois momentos: a cada letra, o leitor não parava de falar.
          if (left && (left.count === 10 || left.count === 0)) {
            announce(left.text);
          }
        }}
        {...textarea}
      />
      <FieldNote id={noteId} hint={hint} error={error} />
      {maxLength !== undefined && (
        <p
          ref={counter}
          id={countId}
          className="mt-1 text-right text-sm text-muted-foreground tabular-nums empty:hidden"
        />
      )}
    </div>
  );
}
