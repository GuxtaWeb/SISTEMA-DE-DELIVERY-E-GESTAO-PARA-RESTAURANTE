import type { Shift, StoreStatus, Weekday } from "@/types/restaurant";

const DAY_NAMES = [
  "Domingo",
  "Segunda",
  "Terça",
  "Quarta",
  "Quinta",
  "Sexta",
  "Sábado",
];

/** Como se fala: "18h30", "1h", "meia-noite". */
export function formatTime(time: string): string {
  if (time === "00:00") return "meia-noite";
  const [hours, minutes] = time.split(":");
  return `${Number(hours)}h${minutes === "00" ? "" : minutes}`;
}

export function describeStatus(status: StoreStatus): string {
  if (status.isOpen) {
    return status.closesAt
      ? `Aberto até ${formatTime(status.closesAt)}`
      : "Aberto agora";
  }
  if (!status.nextOpening) return "Fechado no momento";

  const { daysAhead, weekday, opensAt } = status.nextOpening;
  const day =
    ["hoje", "amanhã"][daysAhead] ?? DAY_NAMES[weekday].toLowerCase();
  return `Abre ${day} ${at(opensAt)}`;
}

export type DayHours = { weekday: Weekday; name: string; hours: string };

/** A semana para a tabela de horários, a partir da segunda. */
export function listWeek(shifts: Shift[]): DayHours[] {
  return ([1, 2, 3, 4, 5, 6, 0] as const).map((weekday) => ({
    weekday,
    name: DAY_NAMES[weekday],
    hours: describeDay(shifts.filter((shift) => shift.weekday === weekday)),
  }));
}

function describeDay(shifts: Shift[]): string {
  if (shifts.length === 0) return "Fechado";
  return shifts
    .toSorted((a, b) => a.opensAt.localeCompare(b.opensAt))
    .map(({ opensAt, closesAt }) =>
      opensAt === closesAt
        ? "24 horas"
        : `${formatTime(opensAt)} ${at(closesAt)}`,
    )
    .join(" e ");
}

/** "às 18h", mas "à 1h" e "à meia-noite". */
function at(time: string): string {
  const text = formatTime(time);
  return `${/^(1h|meia)/.test(text) ? "à" : "às"} ${text}`;
}
