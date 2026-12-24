"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  useForm,
  type DefaultValues,
  type FieldValues,
  type Path,
} from "react-hook-form";
import type { z } from "zod";

/**
 * A tela guardada pelo Next reaparece com o salvo de agora, sem apagar o que foi
 * digitado. `empty` é o começo de quem ainda não foi salvo.
 */
export const savedOptions = <T extends FieldValues>(
  saved: T | undefined,
  empty?: T,
) => ({
  defaultValues: (saved ?? empty) as DefaultValues<T>,
  values: saved,
  resetOptions: { keepDirtyValues: true },
});

/** O NaN do dinheiro mal escrito não é o mesmo que vazio. */
const text = (value: unknown) =>
  JSON.stringify([value], (_, each) => (Number.isNaN(each) ? "NaN" : each));

/** O que se mexeu enquanto a ação gravava o que foi mandado. */
export function changedWhileSaving<T extends FieldValues>(
  now: T,
  sent: T,
): Path<T>[] {
  return (Object.keys(now) as Path<T>[]).filter(
    (key) => text(now[key]) !== text(sent[key]),
  );
}

/** O formulário do painel: valida no navegador e acompanha o que está salvo. */
export function useSavedForm<T extends FieldValues>(
  schema: z.ZodType<unknown, T>,
  saved: T | undefined,
  empty?: T,
) {
  const form = useForm<T>({
    // `raw`: a ação recebe o que foi digitado e confere de novo.
    resolver: zodResolver(schema, undefined, { raw: true }),
    ...savedOptions(saved, empty),
  });

  /** O `reset` herda o `resetOptions`: para descartar, é preciso desligar. */
  const discard = (values?: T) =>
    form.reset(values, { keepDirtyValues: false });

  /** Mostra o que foi gravado; o que se mexeu enquanto salvava continua. */
  function accept(next: T, sent: T) {
    const now = form.getValues();
    discard(next);
    for (const key of changedWhileSaving(now, sent)) {
      form.setValue(key, now[key as keyof T] as never, { shouldDirty: true });
    }
  }

  return { ...form, discard, accept };
}
