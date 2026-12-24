/** As contas de uma lista que se reordena, sem DOM. */

export type Row = { top: number; height: number };

export function moveItem<Item>(
  list: readonly Item[],
  from: number,
  to: number,
): Item[] {
  const next = [...list];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

const middle = ({ top, height }: Row) => top + height / 2;

/**
 * Onde a linha arrastada cairia. Vale a beirada que vai na frente, e não o meio
 * dela: com alturas diferentes, uma linha alta demoraria a trocar de lugar.
 */
export function dropIndex(
  rows: readonly Row[],
  from: number,
  offset: number,
): number {
  const top = rows[from].top + offset;
  const bottom = top + rows[from].height;
  let to = from;
  for (let i = from + 1; i < rows.length; i++) {
    if (bottom > middle(rows[i])) to = i;
  }
  for (let i = from - 1; i >= 0; i--) {
    if (top < middle(rows[i])) to = i;
  }
  return to;
}

/** Quanto cada linha anda para mostrar a arrastada no lugar novo. */
export function rowShifts(
  rows: readonly Row[],
  from: number,
  to: number,
): number[] {
  const own = rows[from];
  const gap =
    rows.length > 1 ? rows[1].top - (rows[0].top + rows[0].height) : 0;
  const step = own.height + gap;

  return rows.map((row, i) => {
    if (i === from) {
      return to > from
        ? rows[to].top + rows[to].height - own.height - own.top
        : rows[to].top - own.top;
    }
    if (i > from && i <= to) return -step;
    if (i < from && i >= to) return step;
    return 0;
  });
}

/** Para onde a tecla leva. Null: a tecla não move. */
export function keyIndex(
  key: string,
  index: number,
  count: number,
): number | null {
  if (key === "ArrowUp") return Math.max(0, index - 1);
  if (key === "ArrowDown") return Math.min(count - 1, index + 1);
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  return null;
}

const EDGE = 80;
const FASTEST = 14;

/** Pontos por quadro para rolar quando o dedo chega perto de uma borda. */
export function autoScrollSpeed(y: number, top: number, bottom: number) {
  const near = (distance: number) =>
    Math.ceil((Math.min(EDGE, EDGE - distance) / EDGE) * FASTEST);

  if (y < top + EDGE) return -near(y - top);
  if (y > bottom - EDGE) return near(bottom - y);
  return 0;
}
