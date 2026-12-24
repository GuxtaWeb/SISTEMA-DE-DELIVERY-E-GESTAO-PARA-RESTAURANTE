"use client";

import { Copy, Plus, Trash2 } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { flushSync } from "react-dom";
import { FormCard, PanelForm } from "@/components/admin/form";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Field } from "@/components/ui/field";
import { notify } from "@/components/ui/notices";
import wrap from "@/components/ui/wrap.module.css";
import { copyDay, findShiftProblems } from "@/lib/calculations/week";
import { trySave } from "@/lib/panel/save";
import { DAY_NAMES, describeShiftEnd } from "@/lib/restaurant/hours-text";
import { announce } from "@/lib/utils/announce";
import type { SaveResult } from "@/types/panel";
import type { Shift, Weekday } from "@/types/restaurant";
import {
  addRow,
  isSameWeek,
  mergeWeek,
  toRows,
  toShifts,
  WEEK_ORDER,
  type Row,
} from "./week-rows";

type Props = {
  initial: Shift[];
  save: (shifts: Shift[]) => Promise<SaveResult<never, Shift[]>>;
};

type Copying = { from: Weekday; to: Weekday[] };

/** A semana inteira: os turnos de cada dia, gravados de uma vez. */
export function HoursScreen({ initial, save }: Props) {
  const [rows, setRows] = useState(() => toRows(initial));
  const [saved, setSaved] = useState(() => toShifts(rows));
  const [hasTried, setHasTried] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copying, setCopying] = useState<Copying | null>(null);
  const [copyError, setCopyError] = useState<string | null>(null);
  const [known, setKnown] = useState(initial);
  const root = useRef<HTMLDivElement>(null);
  const latest = useRef(rows);

  // A tela guardada pelo Next volta com outro `initial`. Enquanto salva, espera:
  // a resposta diz antes o que ficou gravado.
  if (!isSaving && !isSameWeek(initial, known)) {
    const next = toShifts(toRows(initial));
    setKnown(initial);
    setRows(mergeWeek(rows, saved, next));
    setSaved(next);
  }

  const shifts = toShifts(rows);
  const isDirty = !isSameWeek(shifts, saved);
  // Só depois de tentar salvar: antes, o turno pela metade é só o começo dele.
  const problems = hasTried ? findShiftProblems(shifts) : [];

  function change(next: Row[]) {
    latest.current = next;
    setRows(next);
  }

  /** Muda a semana e leva o foco: o botão tocado pode ter sumido. */
  function changeAndFocus(next: Row[], selector: string) {
    flushSync(() => change(next));
    root.current?.querySelector<HTMLElement>(selector)?.focus();
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (findShiftProblems(shifts).length > 0) {
      flushSync(() => setHasTried(true));
      root.current
        ?.querySelector<HTMLElement>('[aria-invalid="true"]')
        ?.focus();
      return;
    }
    latest.current = rows;
    setIsSaving(true);
    const result = await trySave(() => save(shifts));
    setIsSaving(false);
    if (!result.ok) return setError(result.error);

    const next = toRows(result.data);
    setSaved(toShifts(next));
    setHasTried(false);
    // O que se mudou enquanto salvava continua, como não salvo.
    if (isSameWeek(latest.current, shifts)) change(next);
    notify.saved("Horários salvos");
  }

  function copy() {
    if (!copying) return;
    if (copying.to.length === 0) return setCopyError("Marque ao menos um dia.");
    change(toRows(copyDay(shifts, copying.from, copying.to)));
    setCopying(null);
    announce(`Horários de ${DAY_NAMES[copying.from]} copiados. Falta salvar.`);
  }

  return (
    <>
      <PanelForm
        onSubmit={submit}
        isDirty={isDirty}
        isSaving={isSaving}
        error={error}
        onDiscard={() => {
          setError(null);
          setHasTried(false);
          change(toRows(saved));
        }}
      >
        <div ref={root} className="flex flex-col gap-4">
          {WEEK_ORDER.map((weekday) => {
            const day = DAY_NAMES[weekday];
            const own = rows.filter((row) => row.weekday === weekday);
            const addId = `add-${weekday}`;

            return (
              <FormCard key={weekday} title={day}>
                {own.length === 0 ? (
                  <p className="text-muted-foreground">Fechado</p>
                ) : (
                  <ul className="flex flex-col gap-4">
                    {own.map((row, index) => {
                      const turn = `${day}, turno ${index + 1}`;
                      const at = rows.indexOf(row);
                      const problem = (field: "opensAt" | "closesAt") =>
                        problems.find(
                          (each) => each.index === at && each.field === field,
                        )?.message;
                      const end = describeShiftEnd(row);
                      const set = (changes: Partial<Shift>) =>
                        change(
                          rows.map((each) =>
                            each.key === row.key
                              ? { ...each, ...changes }
                              : each,
                          ),
                        );

                      return (
                        <li key={row.key}>
                          <div className="flex flex-wrap items-start gap-2">
                            <div className="grid min-w-0 flex-1 basis-48 grid-cols-[repeat(auto-fit,minmax(min(7rem,100%),1fr))] gap-2">
                              <Field
                                label="Abre"
                                aria-label={`${turn}, abre`}
                                type="time"
                                data-open={`${weekday}-${index}`}
                                value={row.opensAt}
                                onChange={(event) =>
                                  set({ opensAt: event.target.value })
                                }
                                error={problem("opensAt")}
                              />
                              <Field
                                label="Fecha"
                                aria-label={`${turn}, fecha`}
                                type="time"
                                value={row.closesAt}
                                onChange={(event) =>
                                  set({ closesAt: event.target.value })
                                }
                                error={problem("closesAt")}
                              />
                            </div>
                            <Button
                              variant="ghost"
                              size="icon-lg"
                              className={`${wrap.icon} mt-7.5 ml-auto text-destructive`}
                              aria-label={`Remover turno ${index + 1} de ${day}`}
                              onClick={() => {
                                // O turno que toma o lugar, o anterior ou o botão.
                                const target = Math.min(index, own.length - 2);
                                changeAndFocus(
                                  rows.filter((each) => each.key !== row.key),
                                  target < 0
                                    ? `[data-add="${addId}"]`
                                    : `[data-open="${weekday}-${target}"]`,
                                );
                              }}
                            >
                              <Trash2 strokeWidth={1.75} aria-hidden="true" />
                            </Button>
                          </div>
                          <p
                            aria-live="polite"
                            className="mt-1 text-sm font-semibold empty:hidden"
                          >
                            {end}
                          </p>
                        </li>
                      );
                    })}
                  </ul>
                )}
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    size="lg"
                    className={wrap.button}
                    data-add={addId}
                    aria-label={`Adicionar turno: ${day}`}
                    onClick={() =>
                      changeAndFocus(
                        addRow(rows, weekday),
                        `[data-open="${weekday}-${own.length}"]`,
                      )
                    }
                  >
                    <Plus strokeWidth={1.75} aria-hidden="true" />
                    Adicionar turno
                  </Button>
                  {own.length > 0 && (
                    <Button
                      variant="ghost"
                      size="lg"
                      className={wrap.button}
                      aria-label={`Copiar para os outros dias: ${day}`}
                      onClick={() => {
                        setCopyError(null);
                        setCopying({
                          from: weekday,
                          to: WEEK_ORDER.filter((other) => other !== weekday),
                        });
                      }}
                    >
                      <Copy strokeWidth={1.75} aria-hidden="true" />
                      Copiar para os outros dias
                    </Button>
                  )}
                </div>
              </FormCard>
            );
          })}
        </div>
      </PanelForm>

      <ConfirmDialog
        open={copying !== null}
        onOpenChange={(open) => !open && setCopying(null)}
        title={`Copiar os horários de ${copying ? DAY_NAMES[copying.from] : ""}`}
        cancelLabel="Cancelar"
        confirmLabel="Copiar"
        error={copyError}
        onConfirm={copy}
      >
        {copying && (
          <CopyDays
            {...copying}
            onChange={(to) => {
              setCopyError(null);
              setCopying({ ...copying, to });
            }}
          />
        )}
      </ConfirmDialog>
    </>
  );
}

function CopyDays({
  from,
  to,
  onChange,
}: Copying & { onChange: (to: Weekday[]) => void }) {
  return (
    <fieldset>
      <legend>O que há nos dias marcados será substituído.</legend>
      <ul className="mt-2">
        {WEEK_ORDER.filter((weekday) => weekday !== from).map((weekday) => (
          <li key={weekday}>
            <label className="flex min-h-11 cursor-pointer items-center gap-3">
              <input
                type="checkbox"
                className="size-5 shrink-0 accent-primary"
                checked={to.includes(weekday)}
                onChange={(event) =>
                  onChange(
                    event.target.checked
                      ? [...to, weekday]
                      : to.filter((other) => other !== weekday),
                  )
                }
              />
              {DAY_NAMES[weekday]}
            </label>
          </li>
        ))}
      </ul>
    </fieldset>
  );
}
