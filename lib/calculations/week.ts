import { toMinutes } from "@/lib/calculations/store-hours";
import { at, DAY_NAMES } from "@/lib/restaurant/hours-text";
import type { Shift, Weekday } from "@/types/restaurant";

/* A semana que o dono cadastra, com a mesma regra de sobreposição do banco. */

export type ShiftProblem = {
  /** Posição na lista recebida. */
  index: number;
  field: "opensAt" | "closesAt";
  message: string;
};

export const SHIFT_TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

const DAY = 24 * 60;
const WEEK = 7 * DAY;

/** No máximo um problema por turno e campo. */
export function findShiftProblems(shifts: Shift[]): ShiftProblem[] {
  const problems: ShiftProblem[] = [];
  const filled: { index: number; shift: Shift; start: number; size: number }[] =
    [];

  shifts.forEach((shift, index) => {
    const opens = SHIFT_TIME.test(shift.opensAt);
    const closes = SHIFT_TIME.test(shift.closesAt);
    if (!opens) {
      const message = shift.opensAt
        ? "Confira a hora de abrir."
        : "Diga a que horas abre.";
      problems.push({ index, field: "opensAt", message });
    }
    if (!closes) {
      const message = shift.closesAt
        ? "Confira a hora de fechar."
        : "Diga a que horas fecha.";
      problems.push({ index, field: "closesAt", message });
    }
    if (!opens || !closes) return;

    const from = toMinutes(shift.opensAt);
    // Fechar na hora de abrir ou antes é no dia seguinte.
    const size = (toMinutes(shift.closesAt) - from + DAY) % DAY || DAY;
    filled.push({ index, shift, start: shift.weekday * DAY + from, size });
  });

  // Quem começa dentro de outro leva o aviso. O resto da divisão faz o sábado
  // virar domingo, e encostar não conta.
  for (const later of filled) {
    const earlier = filled.find((other) => {
      const gap = (later.start - other.start + WEEK) % WEEK;
      // No mesmo minuto, o aviso fica no segundo da lista.
      if (gap === 0) return other.index < later.index;
      return gap < other.size;
    });
    if (!earlier) continue;
    problems.push({
      index: later.index,
      field: "opensAt",
      message: describeClash(later.shift, earlier.shift),
    });
  }

  return problems.sort((a, b) => a.index - b.index);
}

function describeClash(shift: Shift, other: Shift): string {
  const day = DAY_NAMES[other.weekday].toLowerCase();
  const same = shift.weekday === other.weekday;
  if (same && shift.opensAt === other.opensAt) {
    return `Já há um turno de ${day} que abre ${at(other.opensAt)}.`;
  }
  const which = same ? "o outro" : "o";
  return `Este turno começa antes de ${which} de ${day} fechar, ${at(other.closesAt)}.`;
}

/** Os dias de destino passam a ter os mesmos turnos do dia copiado. */
export function copyDay(
  shifts: Shift[],
  from: Weekday,
  to: Weekday[],
): Shift[] {
  const targets = [...new Set(to)].filter((weekday) => weekday !== from);
  const source = shifts.filter((shift) => shift.weekday === from);
  return [
    ...shifts.filter((shift) => !targets.includes(shift.weekday)),
    ...targets.flatMap((weekday) =>
      source.map((shift) => ({ ...shift, weekday })),
    ),
  ];
}
