import type {
  NextOpening,
  Operation,
  Shift,
  StoreStatus,
  Weekday,
} from "@/types/restaurant";

/** Dia da semana e minutos desde a meia-noite, no fuso do restaurante. */
type LocalClock = { weekday: Weekday; minutes: number };

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function getStoreStatus(
  { mode, shifts, timeZone }: Operation,
  now: Date,
): StoreStatus {
  if (mode === "closed") return { isOpen: false, nextOpening: null };
  if (mode === "open") return { isOpen: true, closesAt: null };

  const clock = toLocalClock(now, timeZone);
  const current = shifts.find((shift) => isRunning(shift, clock));

  return current
    ? { isOpen: true, closesAt: current.closesAt }
    : { isOpen: false, nextOpening: findNextOpening(shifts, clock) };
}

function isRunning(shift: Shift, { weekday, minutes }: LocalClock): boolean {
  const opens = toMinutes(shift.opensAt);
  const closes = toMinutes(shift.closesAt);
  const crossesMidnight = closes <= opens;

  if (shift.weekday === weekday) {
    return minutes >= opens && (crossesMidnight || minutes < closes);
  }

  const startedYesterday = shift.weekday === addDays(weekday, -1);
  return startedYesterday && crossesMidnight && minutes < closes;
}

function findNextOpening(
  shifts: Shift[],
  clock: LocalClock,
): NextOpening | null {
  // Vai até 7 para alcançar o mesmo dia da semana seguinte.
  for (let daysAhead = 0; daysAhead <= 7; daysAhead++) {
    const weekday = addDays(clock.weekday, daysAhead);
    const [next] = shifts
      .filter((shift) => shift.weekday === weekday)
      .filter(
        (shift) => daysAhead > 0 || toMinutes(shift.opensAt) > clock.minutes,
      )
      .sort((a, b) => toMinutes(a.opensAt) - toMinutes(b.opensAt));

    if (next) return { daysAhead, weekday, opensAt: next.opensAt };
  }
  return null;
}

/** Que dia é no restaurante, que pode já ser outro no servidor. */
export function getLocalWeekday(instant: Date, timeZone: string): Weekday {
  return toLocalClock(instant, timeZone).weekday;
}

function toLocalClock(instant: Date, timeZone: string): LocalClock {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(instant);
  const read = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";

  return {
    weekday: WEEKDAYS.indexOf(read("weekday")) as Weekday,
    minutes: toMinutes(`${read("hour")}:${read("minute")}`),
  };
}

function toMinutes(time: string): number {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

function addDays(weekday: Weekday, days: number): Weekday {
  return ((weekday + days + 7) % 7) as Weekday;
}
