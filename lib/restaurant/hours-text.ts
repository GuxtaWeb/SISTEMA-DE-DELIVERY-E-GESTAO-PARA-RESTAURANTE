import {
  addDays,
  getStoreStatus,
  toMinutes,
  type Slot,
} from "@/lib/calculations/store-hours";
import { nextDay } from "@/lib/orders/day";
import type {
  NextOpening,
  Operation,
  Shift,
  StoreStatus,
  Weekday,
} from "@/types/restaurant";

export const DAY_NAMES = [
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

export const NO_HOURS = "O restaurante ainda não informou os horários.";

export function describeStatus(status: StoreStatus): string {
  if (status.isOpen) {
    return status.closesAt
      ? `Aberto até ${formatTime(status.closesAt)}`
      : "Aberto agora";
  }
  if (status.isMissingHours) return "Horários ainda não informados";
  if (!status.nextOpening) return "Fechado no momento";
  return describeOpening(status.nextOpening);
}

function describeOpening({ daysAhead, weekday, opensAt }: NextOpening) {
  const day =
    ["hoje", "amanhã"][daysAhead] ?? DAY_NAMES[weekday].toLowerCase();
  return `Abre ${day} ${at(opensAt)}`;
}

/** Para quem cadastra: o que o turno tem de diferente. Null: fecha no mesmo dia. */
export function describeShiftEnd({
  weekday,
  opensAt,
  closesAt,
}: Shift): string | null {
  // Hora pela metade, enquanto se digita, não diz nada.
  if (!opensAt || !closesAt) return null;
  if (toMinutes(closesAt) > toMinutes(opensAt)) return null;

  // Meia-noite é o fim do próprio dia: dizer "de sábado" confundiria.
  const day =
    closesAt === "00:00"
      ? ""
      : ` de ${DAY_NAMES[addDays(weekday, 1)].toLowerCase()}`;
  if (opensAt !== closesAt) return `Fecha ${at(closesAt)}${day}`;

  const until = at(closesAt).replace("à", "a");
  return `Aberto 24 horas, até ${until}${day}`;
}

/** O botão de abrir e fechar do painel: como está e até quando vale. */
export function describeSwitch(
  operation: Operation,
  now: Date,
): { isOpen: boolean; title: string; detail: string } {
  if (operation.mode === "closed") {
    return {
      isOpen: false,
      // Sem "por você": a loja nova já nasce assim.
      title: "Fechado",
      detail: "Só abre quando você abrir",
    };
  }
  if (operation.mode === "open") {
    return {
      isOpen: true,
      title: "Aberto por você",
      detail: "Só fecha quando você fechar",
    };
  }

  const status = getStoreStatus(operation, now);
  if (status.isOpen) {
    // No automático, aberto sempre tem hora de fechar.
    const closing = status.closesAt ? `Fecha ${at(status.closesAt)}, ` : "";
    return { isOpen: true, title: "Aberto", detail: `${closing}pelo horário` };
  }
  return {
    isOpen: false,
    title: "Fechado",
    detail: status.nextOpening
      ? `${describeOpening(status.nextOpening)}, pelo horário`
      : "Faltam os horários de funcionamento",
  };
}

/** "Hoje", "Amanhã" ou "Sexta 25/12". `today` é "AAAA-MM-DD". */
export function describeSlotDay(slot: Slot, today: string): string {
  const name = DAY_NAMES[slot.weekday];
  return nearDay(slot, today) ?? `${name} ${shortDate(slot)}`;
}

/** "Amanhã, 24/12, às 18h30". */
export function describeSlot(slot: Slot, today: string): string {
  const name = nearDay(slot, today) ?? DAY_NAMES[slot.weekday];
  return `${name}, ${shortDate(slot)}, ${at(slot.time)}`;
}

function nearDay({ day }: Slot, today: string): string | null {
  if (day === today) return "Hoje";
  return day === nextDay(today) ? "Amanhã" : null;
}

const shortDate = ({ day }: Slot) => `${day.slice(8)}/${day.slice(5, 7)}`;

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
export function at(time: string): string {
  const text = formatTime(time);
  return `${/^(1h|meia)/.test(text) ? "à" : "às"} ${text}`;
}
