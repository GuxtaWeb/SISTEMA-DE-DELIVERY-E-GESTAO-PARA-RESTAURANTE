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

export function toShifts(rows: Row[]): Shift[] {
  return rows.map(({ weekday, opensAt, closesAt }) => ({
    weekday,
    opensAt,
    closesAt,
  }));
}
