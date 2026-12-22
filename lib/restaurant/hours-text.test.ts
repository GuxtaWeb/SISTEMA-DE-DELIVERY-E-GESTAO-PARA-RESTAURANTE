import { describe, expect, test } from "vitest";
import type { Shift, Weekday } from "@/types/restaurant";
import { describeStatus, formatTime, listWeek } from "./hours-text";

test.each([
  ["18:00", "18h"],
  ["18:30", "18h30"],
  ["09:05", "9h05"],
  ["01:00", "1h"],
  ["00:00", "meia-noite"],
  ["12:00", "12h"],
])("formatTime: %s vira %s", (time, text) => {
  expect(formatTime(time)).toBe(text);
});

describe("describeStatus", () => {
  const closed = (daysAhead: number, weekday: Weekday, opensAt = "18:00") =>
    describeStatus({
      isOpen: false,
      nextOpening: { daysAhead, weekday, opensAt },
    });

  test("aberto", () => {
    expect(describeStatus({ isOpen: true, closesAt: "01:00" })).toBe(
      "Aberto até 1h",
    );
    expect(describeStatus({ isOpen: true, closesAt: "00:00" })).toBe(
      "Aberto até meia-noite",
    );
    expect(describeStatus({ isOpen: true, closesAt: null })).toBe(
      "Aberto agora",
    );
  });

  test("fechado diz quando abre", () => {
    expect(closed(0, 1)).toBe("Abre hoje às 18h");
    expect(closed(0, 1, "01:30")).toBe("Abre hoje à 1h30");
    expect(closed(1, 2, "11:30")).toBe("Abre amanhã às 11h30");
    expect(closed(3, 5)).toBe("Abre sexta às 18h");
    expect(closed(6, 6)).toBe("Abre sábado às 18h");
    expect(closed(1, 2, "00:00")).toBe("Abre amanhã à meia-noite");
  });

  test("sem próxima abertura", () => {
    expect(describeStatus({ isOpen: false, nextOpening: null })).toBe(
      "Fechado no momento",
    );
  });
});

describe("listWeek", () => {
  const shift = (
    weekday: Weekday,
    opensAt: string,
    closesAt: string,
  ): Shift => ({ weekday, opensAt, closesAt });

  test("começa na segunda e mostra o dia sem turno como fechado", () => {
    const week = listWeek([shift(2, "18:00", "23:00")]);
    expect(week.map(({ name }) => name)).toEqual([
      "Segunda",
      "Terça",
      "Quarta",
      "Quinta",
      "Sexta",
      "Sábado",
      "Domingo",
    ]);
    expect(week[0].hours).toBe("Fechado");
    expect(week[1]).toEqual({
      weekday: 2,
      name: "Terça",
      hours: "18h às 23h",
    });
  });

  test("junta os turnos do dia em ordem", () => {
    const [monday] = listWeek([
      shift(1, "18:00", "01:00"),
      shift(1, "11:00", "15:00"),
    ]);
    expect(monday.hours).toBe("11h às 15h e 18h à 1h");
  });

  test("vira o dia inteiro quando abre e fecha na mesma hora", () => {
    const [monday] = listWeek([shift(1, "00:00", "00:00")]);
    expect(monday.hours).toBe("24 horas");
  });
});
