import type { Shift, Weekday } from "@/types/restaurant";

/* A semana como a tela a edita: turnos com uma chave que não muda. */

export type Row = Shift & { key: number };

/** A semana começa na segunda. */
export const WEEK_ORDER: readonly Weekday[] = [1, 2, 3, 4, 5, 6, 0];

let lastKey = 0;

const position = ({ weekday }: Shift) => WEEK_ORDER.indexOf(weekday);

/** Por dia, na ordem da tela; dentro do dia, fica como está. */
export const byDay = (rows: Row[]) =>
  rows.toSorted((a, b) => position(a) - position(b));

/** O que veio do banco ou da cópia, já com os turnos do dia em ordem. */
export function toRows(shifts: Shift[]): Row[] {
  return byDay(
    shifts
      .toSorted((a, b) => a.opensAt.localeCompare(b.opensAt))
      .map((shift) => ({ ...shift, key: ++lastKey })),
  );
}

export function addRow(rows: Row[], weekday: Weekday): Row[] {
  return byDay([
    ...rows,
    { weekday, opensAt: "", closesAt: "", key: ++lastKey },
  ]);
}

/**
 * O salvo mudou em outro lugar: o dia sem alteração recebe o novo, e o mexido
 * fica como está. O turno que não mudou mantém a chave.
 */
export function mergeWeek(
  rows: Row[],
  saved: Shift[],
  incoming: Shift[],
): Row[] {
  const next = toRows(incoming);
  return WEEK_ORDER.flatMap((weekday) => {
    const isOfDay = (shift: Shift) => shift.weekday === weekday;
    const own = rows.filter(isOfDay);
    if (!isSameWeek(toShifts(own), saved.filter(isOfDay))) return own;
    return next
      .filter(isOfDay)
      .map(
        (row) =>
          own.find(
            (old) =>
              old.opensAt === row.opensAt && old.closesAt === row.closesAt,
          ) ?? row,
      );
  });
}

/** Os mesmos turnos, na mesma ordem. */
export function isSameWeek(a: Shift[], b: Shift[]): boolean {
  return JSON.stringify(toShifts(a)) === JSON.stringify(toShifts(b));
}

export function toShifts(rows: Shift[]): Shift[] {
  return rows.map(({ weekday, opensAt, closesAt }) => ({
    weekday,
    opensAt,
    closesAt,
  }));
}
