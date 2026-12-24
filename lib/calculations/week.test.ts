import { describe, expect, test } from "vitest";
import type { Shift, Weekday } from "@/types/restaurant";
import { copyDay, findShiftProblems } from "./week";

const shift = (weekday: Weekday, opensAt: string, closesAt: string): Shift => ({
  weekday,
  opensAt,
  closesAt,
});

describe("findShiftProblems", () => {
  test.each([
    ["semana vazia", []],
    ["turnos que se encostam", [shift(1, "11:00", "15:00"), shift(1, "15:00", "18:00")]],
    ["o que passa da meia-noite e o que começa quando ele acaba", [shift(5, "18:00", "02:00"), shift(6, "02:00", "04:00")]],
    ["sábado encostando no domingo", [shift(6, "18:00", "02:00"), shift(0, "02:00", "10:00")]],
    ["24 horas seguidas de outra", [shift(1, "08:00", "08:00"), shift(2, "08:00", "08:00")]],
    ["até a meia-noite", [shift(1, "18:00", "00:00"), shift(2, "00:00", "03:00")]],
  ])("aceita %s", (_, week) => {
    expect(findShiftProblems(week)).toEqual([]);
  });

  test("o aviso fica em quem começa antes de o outro fechar, mesmo fora de ordem", () => {
    const week = [shift(6, "01:00", "05:00"), shift(5, "18:00", "02:00")];

    expect(findShiftProblems(week)).toEqual([
      {
        index: 0,
        field: "opensAt",
        message: "Este turno começa antes de o de sexta fechar, às 2h.",
      },
    ]);
  });

  test("de sábado para domingo", () => {
    const week = [shift(0, "00:30", "04:00"), shift(6, "18:00", "01:00")];

    expect(findShiftProblems(week)).toMatchObject([
      { index: 0, message: "Este turno começa antes de o de sábado fechar, à 1h." },
    ]);
  });

  test("no mesmo dia", () => {
    const week = [shift(1, "11:00", "15:00"), shift(1, "14:00", "18:00")];

    expect(findShiftProblems(week)).toMatchObject([
      { index: 1, message: "Este turno começa antes de o outro de segunda fechar, às 15h." },
    ]);
  });

  test("abrindo na mesma hora, o segundo leva o aviso", () => {
    const week = [shift(5, "18:00", "20:00"), shift(5, "18:00", "23:00")];

    expect(findShiftProblems(week)).toEqual([
      { index: 1, field: "opensAt", message: "Já há um turno de sexta que abre às 18h." },
    ]);
  });

  test("abrir e fechar na mesma hora ocupa 24 horas", () => {
    const week = [shift(1, "08:00", "08:00"), shift(2, "07:00", "07:30")];

    expect(findShiftProblems(week)).toMatchObject([{ index: 1 }]);
  });

  test("hora que falta ou torta, cada uma no seu campo", () => {
    const week = [shift(1, "", "25:00"), shift(1, "9:00", "")];

    expect(findShiftProblems(week)).toEqual([
      { index: 0, field: "opensAt", message: "Diga a que horas abre." },
      { index: 0, field: "closesAt", message: "Confira a hora de fechar." },
      { index: 1, field: "opensAt", message: "Confira a hora de abrir." },
      { index: 1, field: "closesAt", message: "Diga a que horas fecha." },
    ]);
  });
});

describe("copyDay", () => {
  const week = [
    shift(1, "11:00", "15:00"),
    shift(1, "18:00", "23:00"),
    shift(2, "09:00", "10:00"),
    shift(3, "09:00", "10:00"),
  ];

  test("troca os turnos dos destinos e deixa o resto", () => {
    const result = copyDay(week, 1, [2, 4, 1, 4]);

    expect(result.filter(({ weekday }) => weekday === 1)).toHaveLength(2);
    for (const day of [2, 4]) {
      expect(result.filter(({ weekday }) => weekday === day)).toMatchObject([
        { opensAt: "11:00" },
        { opensAt: "18:00" },
      ]);
    }
    expect(result.filter(({ weekday }) => weekday === 3)).toEqual([week[3]]);
    expect(result).toHaveLength(7);
  });

  test("copiar um dia fechado fecha os destinos", () => {
    expect(copyDay(week, 0, [1, 2, 3])).toEqual([]);
  });
});
