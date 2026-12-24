"use client";

import { useState, type Ref } from "react";
import { moneyText, readMoney } from "@/lib/calculations/money-input";
import type { Cents } from "@/types/order";
import { FieldNote, useFieldIds, type FieldNotes } from "./field-frame";
import { Input } from "./input";

type Props = FieldNotes & {
  label: string;
  value: Cents | null;
  onValueChange: (cents: Cents | null) => void;
  ref?: Ref<HTMLInputElement>;
  onBlur?: () => void;
  name?: string;
  className?: string;
};

const NOT_MONEY = "Digite um valor, como 12,50";

/** Dinheiro: a pessoa digita em reais, o formulário recebe centavos. */
export function MoneyField({
  label,
  hint,
  error,
  value,
  onValueChange,
  ref,
  onBlur,
  name,
  className,
}: Props) {
  const [field, setField] = useState(() => ({
    text: moneyText(value),
    seen: value,
  }));
  const [isTyping, setIsTyping] = useState(false);

  // Só o valor mudado por fora reescreve o texto; o digitar já o marcou visto.
  if (!Object.is(value, field.seen)) {
    setField({ text: moneyText(value), seen: value });
  }

  const isInvalid = value !== null && Number.isNaN(value);
  // Com "12," ainda digitado, o erro do formulário só atrapalha.
  const shown = isInvalid ? (isTyping ? undefined : NOT_MONEY) : error;
  const { id, noteId, describedBy } = useFieldIds({ hint, error: shown });

  function finish() {
    setIsTyping(false);
    if (!isInvalid) setField({ text: moneyText(value), seen: value });
  }

  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block font-semibold">
        {label}
      </label>
      <Input
        id={id}
        ref={ref}
        name={name}
        inputMode="decimal"
        autoComplete="off"
        placeholder="R$ 0,00"
        value={field.text}
        aria-invalid={shown !== undefined}
        aria-describedby={describedBy}
        onChange={(event) => {
          const text = event.target.value;
          const cents = readMoney(text);
          setIsTyping(true);
          setField({ text, seen: cents });
          onValueChange(cents);
        }}
        onKeyDown={(event) => event.key === "Enter" && finish()}
        onBlur={() => {
          finish();
          onBlur?.();
        }}
      />
      <FieldNote id={noteId} hint={hint} error={shown} />
    </div>
  );
}
