import { nextDay } from "@/lib/orders/day";
import type {
  NextOpening,
  Operation,
  Shift,
  StoreStatus,
  Weekday,
} from "@/types/restaurant";

/** Dia, dia da semana e minutos desde a meia-noite, no fuso do restaurante. */
type LocalClock = { day: string; weekday: Weekday; minutes: number };

/** Um horário que dá para marcar. `day` e `time` são os do relógio de lá. */
export type Slot = {
  /** O instante, em ISO. */
  at: string;
  /** "AAAA-MM-DD". */
  day: string;
  weekday: Weekday;
  /** "18:30". */
  time: string;
};

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MINUTE = 60_000;
// Todo fuso em uso difere do UTC em múltiplos de 15 minutos.
const STEP = 15 * MINUTE;

export function getStoreStatus(
  { mode, shifts, timeZone }: Operation,
  now: Date,
): StoreStatus {
  if (mode === "closed") return { isOpen: false, nextOpening: null };
  if (mode === "open") return { isOpen: true, closesAt: null };
  if (shifts.length === 0) {
    return { isOpen: false, nextOpening: null, isMissingHours: true };
  }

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

/** Só os turnos, sem olhar o botão do dono. */
export function isInShift(
  { shifts, timeZone }: Pick<Operation, "shifts" | "timeZone">,
  at: Date,
): boolean {
  const clock = toLocalClock(at, timeZone);
  return shifts.some((shift) => isRunning(shift, clock));
}

/** A regra do banco para um horário já escolhido. */
export function canScheduleAt(
  operation: Operation,
  at: Date,
  now: Date,
): boolean {
  const { mode, timeZone, scheduleDays } = operation;
  if (scheduleDays === null || mode === "closed" || !(at > now)) return false;

  const lastDay = nextDay(toLocalClock(now, timeZone).day, scheduleDays);
  return (
    toLocalClock(at, timeZone).day <= lastDay && isInShift(operation, at)
  );
}

/** De meia em meia hora, a partir de agora mais a antecedência. */
export function listSlots(
  operation: Operation,
  now: Date,
  leadMinutes: number,
): Slot[] {
  return [...walkSlots(operation, now, leadMinutes)];
}

/** Para no primeiro: é a conta de quem só quer saber se dá para agendar. */
export function hasSlots(
  operation: Operation,
  now: Date,
  leadMinutes = 0,
): boolean {
  return !walkSlots(operation, now, leadMinutes).next().done;
}

// Anda por instantes, e não por horas montadas à mão: no horário de verão há
// hora que não existe e hora que se repete.
function* walkSlots(
  { mode, shifts, timeZone, scheduleDays }: Operation,
  now: Date,
  leadMinutes: number,
): Generator<Slot> {
  if (scheduleDays === null || mode === "closed" || shifts.length === 0) return;

  const lastDay = nextDay(toLocalClock(now, timeZone).day, scheduleDays);
  const earliest = now.getTime() + leadMinutes * MINUTE;
  let instant = Math.ceil(earliest / STEP) * STEP;
  if (instant <= now.getTime()) instant += STEP;

  // A hora repetida tem o mesmo nome: fica a primeira.
  const seen = new Set<string>();
  for (; ; instant += STEP) {
    const clock = toLocalClock(new Date(instant), timeZone);
    if (clock.day > lastDay) return;
    if (clock.minutes % 30 !== 0) continue;
    if (!shifts.some((shift) => isRunning(shift, clock))) continue;

    const slot = slotFrom(new Date(instant), clock);
    const name = `${slot.day} ${slot.time}`;
    if (!seen.has(name)) yield slot;
    seen.add(name);
  }
}

export function toSlot(instant: Date, timeZone: string): Slot {
  return slotFrom(instant, toLocalClock(instant, timeZone));
}

function slotFrom(instant: Date, { day, weekday, minutes }: LocalClock): Slot {
  const two = (value: number) => String(value).padStart(2, "0");
  return {
    at: instant.toISOString(),
    day,
    weekday,
    time: `${two(Math.floor(minutes / 60))}:${two(minutes % 60)}`,
  };
}

/** Que dia é no restaurante, que pode já ser outro no servidor. */
export function getLocalWeekday(instant: Date, timeZone: string): Weekday {
  return toLocalClock(instant, timeZone).weekday;
}

// Criar o formatador custa caro, e a lista de horários faz centenas de contas.
const formats = new Map<string, Intl.DateTimeFormat>();

function formatFor(timeZone: string): Intl.DateTimeFormat {
  let format = formats.get(timeZone);
  if (!format) {
    format = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    });
    formats.set(timeZone, format);
  }
  return format;
}

function toLocalClock(instant: Date, timeZone: string): LocalClock {
  const parts = formatFor(timeZone).formatToParts(instant);
  const read = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";

  return {
    day: `${read("year")}-${read("month")}-${read("day")}`,
    weekday: WEEKDAYS.indexOf(read("weekday")) as Weekday,
    minutes: toMinutes(`${read("hour")}:${read("minute")}`),
  };
}

export function toMinutes(time: string): number {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

export function addDays(weekday: Weekday, days: number): Weekday {
  return ((weekday + days + 7) % 7) as Weekday;
}
