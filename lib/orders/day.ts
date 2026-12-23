/* Dias como "AAAA-MM-DD", sempre no fuso do restaurante. */

const HOUR = 3_600_000;

export function localDay(instant: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(instant);
  const read = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)!.value;

  return `${read("year").padStart(4, "0")}-${read("month")}-${read("day")}`;
}

export function nextDay(day: string, count = 1): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0, 10);
}

/**
 * O primeiro instante do dia. Procurado, e não calculado: no horário de verão há
 * dia que começa à 1h e dia de 23 ou 25 horas.
 */
export function startOfDay(day: string, timeZone: string): Date {
  // Nenhum fuso fica a mais de um dia do UTC.
  const midnight = Date.parse(`${day}T00:00:00Z`);
  let before = midnight - 36 * HOUR;
  let after = midnight + 36 * HOUR;

  while (after - before > 1000) {
    const middle = before + Math.floor((after - before) / 2000) * 1000;
    if (localDay(new Date(middle), timeZone) < day) before = middle;
    else after = middle;
  }
  return new Date(after);
}
