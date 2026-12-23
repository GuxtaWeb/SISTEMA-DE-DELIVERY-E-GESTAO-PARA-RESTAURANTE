const MINUTE = 60_000;

/** O relógio do aparelho pode estar atrasado: nunca negativo. */
export function waitingMinutes(since: string, now: number): number {
  return Math.max(0, Math.floor((now - Date.parse(since)) / MINUTE));
}

export function formatWaiting(minutes: number): string {
  if (minutes < 1) return "agora";
  if (minutes < 60) return `${minutes} min`;
  if (minutes < 24 * 60) {
    const rest = String(minutes % 60).padStart(2, "0");
    return `${Math.floor(minutes / 60)} h ${rest}`;
  }
  const days = Math.floor(minutes / (24 * 60));
  return days === 1 ? "1 dia" : `${days} dias`;
}

/** Para quando foi marcado: "hoje, 19:42" ou "24/12, 19:42". */
export function formatScheduled(
  iso: string,
  timeZone: string,
  now: number | null,
): string {
  const text = formatOrderTime(iso, timeZone, now);
  return now === null || text.includes(",") ? text : `hoje, ${text}`;
}

/** "19:42", ou "22/12, 19:42" quando não é de hoje, no fuso do restaurante. */
export function formatOrderTime(
  iso: string,
  timeZone: string,
  now: number | null,
): string {
  const format = (options: Intl.DateTimeFormatOptions, date: number) =>
    new Intl.DateTimeFormat("pt-BR", { timeZone, ...options }).format(date);
  const day = (date: number) =>
    format({ day: "2-digit", month: "2-digit", year: "numeric" }, date);

  const at = Date.parse(iso);
  const time = format({ hour: "2-digit", minute: "2-digit" }, at);
  if (now === null || day(at) === day(now)) return time;
  return `${format({ day: "2-digit", month: "2-digit" }, at)}, ${time}`;
}
