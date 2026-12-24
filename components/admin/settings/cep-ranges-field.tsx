"use client";

import { Plus, Trash2 } from "lucide-react";
import { useId, useRef } from "react";
import { flushSync } from "react-dom";
import { Button } from "@/components/ui/button";
import { Field, FieldError } from "@/components/ui/field";
import wrap from "@/components/ui/wrap.module.css";
import { applyMask } from "@/lib/utils/apply-mask";
import { maskCep } from "@/lib/utils/masks";
import type { CepRangeForm } from "@/types/settings";

type Message = { message?: string };

type Props = {
  value: CepRangeForm[];
  onChange: (value: CepRangeForm[]) => void;
  /** O erro da lista e o de cada linha, como o formulário os entrega. */
  error?: Message & {
    root?: Message;
    [index: number]: { from?: Message; to?: Message } | undefined;
  };
  /** O `ref` do `Controller`: leva o foco à linha com erro. */
  focusRef?: (target: { focus: () => void }) => void;
};

/** Faixas de CEP, uma por linha. */
export function CepRangesField({ value, onChange, error, focusRef }: Props) {
  const root = useRef<HTMLDivElement | null>(null);
  const hintId = useId();
  const listError = error?.message ?? error?.root?.message;

  /** Muda a lista e leva o foco: o botão tocado pode ter sumido. */
  function changeAndFocus(next: CepRangeForm[], selector: string) {
    flushSync(() => onChange(next));
    root.current?.querySelector<HTMLElement>(selector)?.focus();
  }

  const set = (index: number, changes: Partial<CepRangeForm>) =>
    onChange(
      value.map((row, at) => (at === index ? { ...row, ...changes } : row)),
    );

  return (
    <div
      ref={(node) => {
        root.current = node;
        // No quadro seguinte, o erro já está na linha certa.
        if (node) {
          focusRef?.({
            focus: () =>
              requestAnimationFrame(() =>
                (
                  node.querySelector<HTMLElement>('[aria-invalid="true"]') ??
                  node.querySelector<HTMLElement>("input, button")
                )?.focus(),
              ),
          });
        }
      }}
      className="flex flex-col gap-4"
    >
      <p id={hintId} className="text-sm text-muted-foreground">
        Deixe o “Até” vazio para um CEP só.
      </p>
      {value.length > 0 && (
        <ul className="flex flex-col gap-4">
          {value.map((row, index) => (
            <li key={index} className="flex flex-wrap items-start gap-2">
              <div className="grid min-w-0 flex-1 basis-48 grid-cols-[repeat(auto-fit,minmax(min(8rem,100%),1fr))] gap-2">
                {(["from", "to"] as const).map((column) => {
                  const label = column === "from" ? "De" : "Até";
                  return (
                    <Field
                      key={column}
                      label={label}
                      aria-label={`${label}, faixa ${index + 1}`}
                      data-cep={`${column}-${index}`}
                      inputMode="numeric"
                      autoComplete="off"
                      value={row[column]}
                      onChange={(event) => {
                        applyMask(event.target, maskCep);
                        set(index, { [column]: event.target.value });
                      }}
                      error={error?.[index]?.[column]?.message}
                    />
                  );
                })}
              </div>
              <Button
                variant="ghost"
                size="icon-lg"
                className={`${wrap.icon} mt-7.5 ml-auto text-destructive`}
                aria-label={`Remover faixa ${index + 1}`}
                onClick={() => {
                  // A que toma o lugar, a anterior ou o botão.
                  const target = Math.min(index, value.length - 2);
                  changeAndFocus(
                    value.filter((_, at) => at !== index),
                    target < 0 ? "[data-add]" : `[data-cep="from-${target}"]`,
                  );
                }}
              >
                <Trash2 strokeWidth={1.75} aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      )}
      <div role="alert">
        {listError && <FieldError>{listError}</FieldError>}
      </div>
      <Button
        variant="outline"
        size="lg"
        className={`${wrap.button} w-fit`}
        data-add=""
        aria-describedby={hintId}
        onClick={() =>
          changeAndFocus(
            [...value, { from: "", to: "" }],
            `[data-cep="from-${value.length}"]`,
          )
        }
      >
        <Plus strokeWidth={1.75} aria-hidden="true" />
        Adicionar faixa de CEP
      </Button>
    </div>
  );
}
